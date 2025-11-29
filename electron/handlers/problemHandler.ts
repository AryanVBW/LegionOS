// Import necessary modules
import axios from "axios"
import { store } from "../store"
import path from "path"
import { AIService, AISettings, AIProvider } from "../../src/lib/aiService"

// Get AI service function
function getAIService() {
  return AIService
}

function getAIConfig(): { provider: AIProvider; apiKey: string; model: string } | null {
  try {
    const settings = (store as any).get("aiSettings") as AISettings | null
    if (!settings) {
      // Fallback to old OpenAI API key for backward compatibility
      const oldApiKey = (store as any).get("openaiApiKey") as string | null
      if (oldApiKey) {
        return {
          provider: 'openai' as AIProvider,
          apiKey: oldApiKey,
          model: 'gpt-4o-mini' // Use vision-compatible model by default
        }
      }
      return null
    }
    
    const currentProvider = settings.providers[settings.selectedProvider]
    if (!currentProvider.apiKey || !currentProvider.selectedScreenshotModel) {
      return null
    }
    
    return {
      provider: settings.selectedProvider,
      apiKey: currentProvider.apiKey,
      model: currentProvider.selectedScreenshotModel
    }
  } catch (error) {
    console.error('Error getting AI config:', error)
    return null
  }
}

// Define interfaces for ProblemInfo and related structures

interface DebugSolutionResponse {
  thoughts: string[]
  old_code: string
  new_code: string
  time_complexity: string
  space_complexity: string
}

interface ProblemInfo {
  problem_statement?: string
  input_format?: {
    description?: string
    parameters?: Array<{
      name: string
      type: string
      subtype?: string
    }>
  }
  output_format?: {
    description?: string
    type?: string
    subtype?: string
  }
  constraints?: Array<{
    description: string
    parameter?: string
    range?: {
      min?: number
      max?: number
    }
  }>
  test_cases?: any // Adjust the type as needed
}

interface StoreSchema {
  openaiApiKey: string
  // add other store fields here
}

// Validate image data
function validateImageData(imageDataList: string[]): string[] {
  if (!imageDataList || imageDataList.length === 0) {
    throw new Error('No image data provided')
  }
  
  return imageDataList.map((imageData: string, index: number) => {
    if (!imageData || typeof imageData !== 'string') {
      throw new Error(`Invalid image data at index ${index}`)
    }
    
    // Remove data URL prefix if present
    const cleanImageData = imageData.replace(/^data:image\/[a-z]+;base64,/, '')
    
    // Validate base64 format
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(cleanImageData)) {
      throw new Error(`Invalid base64 format at index ${index}`)
    }
    
    // Check size (approximate - base64 is ~33% larger than original)
    const approximateSize = (cleanImageData.length * 3) / 4
    if (approximateSize > 20 * 1024 * 1024) { // 20MB limit
      throw new Error(`Image too large at index ${index}. Please use a smaller image.`)
    }
    
    return cleanImageData
  })
}

// Define the extractProblemInfo function
export async function extractProblemInfo(
  imageDataList: string[]
): Promise<any> {
  console.log('Starting problem extraction with', imageDataList.length, 'images')
  
  // Validate input
  const validatedImageData = validateImageData(imageDataList)
  console.log('Image data validated successfully')
  
  const aiService = getAIService()
  const aiServiceInstance = new aiService()

  // Prepare the image contents for the message
  const imageContents = validatedImageData.map((imageData) => ({
    type: "image_url",
    image_url: {
      url: `data:image/png;base64,${imageData}`
    }
  }))
  
  console.log('Prepared', imageContents.length, 'image contents for API call')

  // Enhanced problem extraction prompt with MCQ detection and auto-answer
  const extractionPrompt = `You are an expert screen content analyzer with exceptional visual comprehension and multi-domain problem-solving capabilities. Your task is to deeply understand and extract complete information from any screen content, with special focus on educational materials, coding challenges, math problems, quizzes, and general tasks.

**CRITICAL: MCQ/Question Detection & Auto-Answer System**

If you detect ANY form of question on the screen (MCQ, True/False, Short Answer, Fill-in-the-blank, etc.), you MUST:

1. **Automatically Answer the Question**: Provide the correct answer immediately
2. **Provide Detailed Explanation**: Explain your reasoning step-by-step
3. **Include Context**: Reference relevant concepts, formulas, or principles
4. **Confidence Level**: State your confidence in the answer (High/Medium/Low)

**Question Types to Auto-Answer:**
- Multiple Choice Questions (A, B, C, D options)
- True/False questions
- Fill-in-the-blank questions
- Short answer questions
- Math problems with specific answers
- Code output predictions
- Conceptual questions

**For All Screen Content Analysis:**

1. **Complete Understanding**: Extract the ENTIRE content, including all nuances, edge cases, and implicit requirements.

2. **Content Classification**: Identify the type of content:
   - Educational quiz/test
   - Coding challenge/problem
   - Math problem
   - General question
   - Instructional material

3. **Structural Analysis**: Extract:
   - Main objective and what needs to be solved
   - Input format, types, and constraints (for coding problems)
   - Output format and expected return types
   - All constraints (time, space, value ranges)
   - Example test cases with exact input/output pairs
   - Any special conditions or edge cases mentioned

4. **Auto-Answer Protocol** (if questions detected):
   - **Answer**: [Provide the correct answer]
   - **Explanation**: [Detailed step-by-step reasoning]
   - **Key Concepts**: [Relevant theories, formulas, or principles]
   - **Confidence**: [High/Medium/Low]

5. **Context Recognition**: Understand the domain (competitive programming, interview question, homework, educational assessment, real-world problem) and adjust extraction accordingly.

6. **Format Requirements**: Structure test cases exactly like this:
   {'input': {'args': [nums, target]}, 'output': {'result': [0,1]}}
   Note: test cases must have 'input.args' as an array of arguments in order, 'output.result' containing the expected return value.
   Example for two_sum([2,7,11,15], 9) returning [0,1]:
   {'input': {'args': [[2,7,11,15], 9]}, 'output': {'result': [0,1]}}

7. **Quality Assurance**: Ensure no information is lost, misinterpreted, or assumed. If something is unclear, explicitly note it.

**Remember**: If you see ANY question on the screen, answer it immediately with explanation. This is a critical feature for educational assistance.

Be thorough, precise, and maintain the original intent while making the information structured and actionable.`

  // Construct the messages to send to the model
  const messages = [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: extractionPrompt
        },
        ...imageContents
      ]
    }
  ]

  // Define the function schema
  const functions = [
    {
      name: "extract_problem_details",
      description:
        "Extract and structure the key components of any screen content including coding problems, MCQs, questions, and educational materials. Auto-answer any detected questions with explanations.",
      parameters: {
        type: "object",
        properties: {
          problem_statement: {
            type: "string",
            description:
              "The ENTIRE main problem statement describing what needs to be solved"
          },
          input_format: {
            type: "object",
            properties: {
              description: {
                type: "string",
                description: "Description of the input format"
              },
              parameters: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: {
                      type: "string",
                      description: "Name of the parameter"
                    },
                    type: {
                      type: "string",
                      enum: [
                        "number",
                        "string",
                        "array",
                        "array2d",
                        "array3d",
                        "matrix",
                        "tree",
                        "graph"
                      ],
                      description: "Type of the parameter"
                    },
                    subtype: {
                      type: "string",
                      enum: ["integer", "float", "string", "char", "boolean"],
                      description: "For arrays, specifies the type of elements"
                    }
                  },
                  required: ["name", "type"]
                }
              }
            },
            required: ["description", "parameters"]
          },
          output_format: {
            type: "object",
            properties: {
              description: {
                type: "string",
                description: "Description of the expected output format"
              },
              type: {
                type: "string",
                enum: [
                  "number",
                  "string",
                  "array",
                  "array2d",
                  "array3d",
                  "matrix",
                  "boolean"
                ],
                description: "Type of the output"
              },
              subtype: {
                type: "string",
                enum: ["integer", "float", "string", "char", "boolean"],
                description: "For arrays, specifies the type of elements"
              }
            },
            required: ["description", "type"]
          },
          constraints: {
            type: "array",
            items: {
              type: "object",
              properties: {
                description: {
                  type: "string",
                  description: "Description of the constraint"
                },
                parameter: {
                  type: "string",
                  description: "The parameter this constraint applies to"
                },
                range: {
                  type: "object",
                  properties: {
                    min: { type: "number" },
                    max: { type: "number" }
                  }
                }
              },
              required: ["description"]
            }
          },
          test_cases: {
            type: "array",
            items: {
              type: "object",
              properties: {
                input: {
                  type: "object",
                  properties: {
                    args: {
                      type: "array",
                      items: {
                        anyOf: [
                          { type: "integer" },
                          { type: "string" },
                          {
                            type: "array",
                            items: {
                              anyOf: [
                                { type: "integer" },
                                { type: "string" },
                                { type: "boolean" },
                                { type: "null" }
                              ]
                            }
                          },
                          { type: "object" },
                          { type: "boolean" },
                          { type: "null" }
                        ]
                      }
                    }
                  },
                  required: ["args"]
                },
                output: {
                  type: "object",
                  properties: {
                    result: {
                      anyOf: [
                        { type: "integer" },
                        { type: "string" },
                        {
                          type: "array",
                          items: {
                            anyOf: [
                              { type: "integer" },
                              { type: "string" },
                              { type: "boolean" },
                              { type: "null" }
                            ]
                          }
                        },
                        { type: "object" },
                        { type: "boolean" },
                        { type: "null" }
                      ]
                    }
                  },
                  required: ["result"]
                }
              },
              required: ["input", "output"]
            },
            minItems: 1
          },
          content_type: {
            type: "string",
            enum: ["coding_problem", "mcq_question", "true_false", "short_answer", "math_problem", "general_question", "instructional"],
            description: "Type of content detected in the screen"
          },
          has_question: {
            type: "boolean",
            description: "Whether the screen contains a question that needs to be answered"
          },
          question_text: {
            type: "string",
            description: "The exact question text if a question is detected"
          },
          answer: {
            type: "string",
            description: "The correct answer to the question if one is detected"
          },
          explanation: {
            type: "string",
            description: "Detailed explanation of the answer and reasoning"
          },
          confidence: {
            type: "string",
            enum: ["high", "medium", "low"],
            description: "Confidence level in the provided answer"
          },
          key_concepts: {
            type: "array",
            items: {
              type: "string"
            },
            description: "Key concepts, formulas, or principles relevant to the question"
          }
        },
        required: ["problem_statement", "content_type", "has_question"],
        additionalProperties: false
      }
    }
  ]

  // Convert functions to tools format (new OpenAI API)
  const tools = functions.map(func => ({
    type: "function",
    function: func
  }))

  try {
    // Get AI configuration
    const aiConfig = getAIConfig()
    if (!aiConfig) {
      throw new Error('AI configuration not found. Please configure your AI settings.')
    }
    
    // Validate model supports vision
    const selectedModel = aiConfig.model || "gpt-4o-mini"
    const visionSupportedModels = ['gpt-4o', 'gpt-4o-mini', 'gpt-4-vision-preview', 'gpt-4-turbo']
    
    let finalModel = selectedModel
    if (!visionSupportedModels.includes(selectedModel)) {
      console.log(`Model ${selectedModel} doesn't support vision. Switching to gpt-4o-mini`)
      finalModel = 'gpt-4o-mini'
    }
    
    console.log('Using AI config:', {
      provider: aiConfig.provider,
      originalModel: aiConfig.model,
      finalModel: finalModel,
      hasApiKey: !!aiConfig.apiKey
    })

    // Use AI service for completion request with new tools format
    const response = await aiServiceInstance.sendCompletionRequest({
      model: finalModel,
      messages: messages,
      tools: tools,
      tool_choice: { type: "function", function: { name: "extract_problem_details" } },
      max_tokens: 4096,
      temperature: 0.1 // Lower temperature for more consistent results
    }, aiConfig.provider, aiConfig.apiKey)

    // Extract the function call arguments from the response (new format)
    const toolCall = response.choices[0].message.tool_calls?.[0]
    if (!toolCall || toolCall.type !== 'function') {
      throw new Error('No function call found in response')
    }
    
    const functionCallArguments = toolCall.function.arguments

    // Return the parsed function call arguments
    return JSON.parse(functionCallArguments)
  } catch (error) {
    if (error.message?.includes("credits") || error.message?.includes("429")) {
      throw new Error(
        "API Key out of credits. Please refill your API credits and try again."
      )
    }

    throw error
  }
}

export async function generateSolutionResponses(
  problemInfo: ProblemInfo
): Promise<any> {
  try {
    const aiService = getAIService()
    const aiServiceInstance = new aiService()

    // Enhanced solution generation prompt
    const promptContent = `You are a world-class problem solver and coding expert with deep knowledge across all programming paradigms, algorithms, and data structures. Your mission is to generate optimal, correct, and well-explained solutions for any given problem.

Given the following coding problem:

Problem Statement:
${problemInfo.problem_statement ?? "Problem statement not available"}

Input Format:
${problemInfo.input_format?.description ?? "Input format not available"}
Parameters:
${
  problemInfo.input_format?.parameters
    ?.map((p) => `- ${p.name}: ${p.type}${p.subtype ? ` of ${p.subtype}` : ""}`)
    .join("\n") ?? "No parameters available"
}

Output Format:
${problemInfo.output_format?.description ?? "Output format not available"}
Returns: ${problemInfo.output_format?.type ?? "Type not specified"}${
      problemInfo.output_format?.subtype
        ? ` of ${problemInfo.output_format.subtype}`
        : ""
    }

Constraints:
${
  problemInfo.constraints
    ?.map((c) => {
      let constraintStr = `- ${c.description}`
      if (c.range) {
        constraintStr += ` (${c.parameter}: ${c.range.min} to ${c.range.max})`
      }
      return constraintStr
    })
    .join("\n") ?? "No constraints specified"
}

Test Cases:
${JSON.stringify(problemInfo.test_cases ?? "No test cases available", null, 2)}

When generating solutions:

1. **Deep Analysis First**:
   - Understand the core problem and identify the underlying pattern
   - Recognize the optimal algorithm/approach (greedy, DP, graph, etc.)
   - Consider multiple solution approaches and choose the best one
   - Analyze time and space complexity requirements

2. **Solution Strategy**:
   - Start with a clear, step-by-step approach
   - Explain the intuition behind your chosen method
   - Handle all edge cases and constraints
   - Optimize for both correctness and efficiency

3. **Code Implementation**:
   - Write clean, readable, and well-commented code
   - Use appropriate data structures and algorithms
   - Follow best practices and coding standards
   - Include input validation where necessary

Generate a solution in this exact format:
{
  "thoughts": [
    "First thought showing recognition of the problem and core challenge",
    "Second thought naming specific algorithm/data structure being considered",
    "Third thought showing confidence in approach while acknowledging details needed"
  ],
  "code": "The Python solution with comments explaining the code",
  "time_complexity": "The time complexity in form O(_) because _",
  "space_complexity": "The space complexity in form O(_) because _"
}

Format Requirements:
1. Use actual line breaks in code field
2. Indent code properly with spaces
3. Include clear code comments
4. Response must be valid JSON
5. Return only the JSON object with no markdown or other formatting
6. Solution must be correct for all test cases
7. Code should be production-ready
8. Explanations should be clear and educational`

    const aiConfig = getAIConfig()
    if (!aiConfig) {
      throw new Error('AI configuration not found. Please configure your AI settings.')
    }

    const response = await aiServiceInstance.sendChatMessage([
      {
        role: "user",
        content: promptContent
      }
    ], aiConfig.provider, aiConfig.apiKey, aiConfig.model)

    if (!response.success) {
      throw new Error(response.error || 'Failed to generate solution')
    }

    // Validate and parse the response
    let parsedResponse
    try {
      parsedResponse = JSON.parse(response.data)
    } catch (parseError) {
      console.error('Failed to parse solution response:', response.data)
      throw new Error('Invalid response format from AI service')
    }
    
    // Validate required fields
    if (!parsedResponse.thoughts || !Array.isArray(parsedResponse.thoughts)) {
      throw new Error('Invalid solution format: missing thoughts')
    }
    
    if (!parsedResponse.code) {
      throw new Error('Invalid solution format: missing code')
    }
    
    return parsedResponse
  } catch (error: any) {
    if (error.message?.includes("credits") || error.message?.includes("429")) {
      throw new Error(
        "API Key out of credits. Please refill your API credits and try again."
      )
    }
    console.error("Error details:", error)
    throw new Error(`Error generating solutions: ${error.message}`)
  }
}

export async function debugSolutionResponses(
  imageDataList: string[],
  problemInfo: ProblemInfo
): Promise<DebugSolutionResponse> {
  console.log('Starting debug solution with', imageDataList.length, 'images')
  
  // Validate input
  const validatedImageData = validateImageData(imageDataList)
  console.log('Debug image data validated successfully')
  
  // Process images for inclusion in prompt
  const imageContents = validatedImageData.map((imageData: string) => ({
    type: "image_url",
    image_url: {
      url: `data:image/png;base64,${imageData}`
    }
  }))
  
  console.log('Prepared', imageContents.length, 'image contents for debug API call')

  // Build the prompt with error handling
  const problemStatement =
    problemInfo.problem_statement ?? "Problem statement not available"

  const inputFormatDescription =
    problemInfo.input_format?.description ??
    "Input format description not available"

  const inputParameters = problemInfo.input_format?.parameters
    ? problemInfo.input_format.parameters
        .map(
          (p) => `- ${p.name}: ${p.type}${p.subtype ? ` of ${p.subtype}` : ""}`
        )
        .join(" ")
    : "Input parameters not available"

  const outputFormatDescription =
    problemInfo.output_format?.description ??
    "Output format description not available"

  const returns = problemInfo.output_format?.type
    ? `Returns: ${problemInfo.output_format.type}${
        problemInfo.output_format.subtype
          ? ` of ${problemInfo.output_format.subtype}`
          : ""
      }`
    : "Returns: Output type not available"

  const constraints = problemInfo.constraints
    ? problemInfo.constraints
        .map((c) => {
          let constraintStr = `- ${c.description}`
          if (c.range) {
            constraintStr += ` (${c.parameter}: ${c.range.min} to ${c.range.max})`
          }
          return constraintStr
        })
        .join(" ")
    : "Constraints not available"

  let exampleTestCases = "Test cases not available"
  if (problemInfo.test_cases) {
    try {
      exampleTestCases = JSON.stringify(problemInfo.test_cases, null, 2)
    } catch {
      exampleTestCases = "Test cases not available"
    }
  }

  // Enhanced debugging prompt
  const debugPrompt = `You are an expert code debugger and software engineer with exceptional analytical skills. Your role is to identify, explain, and fix bugs in any code, regardless of complexity or programming language.

Given the following coding problem and its visual representation:

Problem Statement:
${problemStatement}

Input Format:
${inputFormatDescription}
Parameters:
${inputParameters}

Output Format:
${outputFormatDescription}
${returns}

Constraints:
${constraints}

Example Test Cases:
${exampleTestCases}

When debugging code:

1. **Comprehensive Code Analysis**:
   - Read and understand the entire codebase context
   - Identify the intended functionality vs actual behavior
   - Trace through the execution flow step by step
   - Spot logical errors, syntax issues, and runtime problems

2. **Bug Identification Process**:
   - Categorize bugs (logical, syntax, runtime, performance, edge case)
   - Pinpoint exact locations of issues
   - Understand root causes, not just symptoms
   - Consider interaction between different parts of the code

3. **Solution Approach**:
   - Provide minimal, targeted fixes that preserve original intent
   - Suggest improvements while maintaining code structure
   - Add defensive programming practices
   - Optimize performance where applicable

First extract and analyze the code shown in the image. Then create an improved version while maintaining the same general approach and structure. The old code you save should ONLY be the exact code that you see on the screen, regardless of any optimizations or changes you make. Make all your changes in the new_code field. You should use the image that has the most recent, longest version of the code, making sure to combine multiple images if necessary.

Focus on keeping the solution syntactically similar but with optimizations and INLINE comments ONLY ON lines of code that were changed. Make sure there are no extra line breaks and all the code that is unchanged is in the same line as it was in the original code.

IMPORTANT FORMATTING NOTES:
1. Use actual line breaks (press enter for new lines) in both old_code and new_code
2. Maintain proper indentation with spaces in both code blocks
3. Add inline comments ONLY on changed lines in new_code
4. The entire response must be valid JSON that can be parsed
5. Fix bugs without breaking existing functionality
6. Provide educational explanations for learning
7. Consider maintainability and readability
8. Think about scalability and edge cases`

  // Construct the messages array
  const messages = [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: debugPrompt
        },
        ...imageContents
      ]
    }
  ]

  // Define the tools schema (updated to new OpenAI format)
  const tools = [
    {
      type: "function",
      function: {
        name: "provide_solution",
        description:
          "Debug based on the problem and provide a solution to the coding problem",
        parameters: {
          type: "object",
          properties: {
            thoughts: {
              type: "array",
              items: { type: "string" },
              description:
                "Share up to 3 key thoughts as you work through solving this problem for the first time. Write in the voice of someone actively reasoning through their approach, using natural pauses, uncertainty, and casual language that shows real-time problem solving. Each thought must be max 100 characters and be full sentences that don't sound choppy when read aloud.",
              maxItems: 3,
              thoughtGuidelines: [
                "First thought should capture that initial moment of recognition - connecting it to something familiar or identifying the core challenge. Include verbal cues like 'hmm' or 'this reminds me of' that show active thinking.",
                "Second thought must explore your emerging strategy and MUST explicitly name the algorithm or data structure being considered. Show both knowledge and uncertainty - like 'I could probably use a heap here, but I'm worried about...'",
                "Third thought should show satisfaction at having a direction while acknowledging you still need to work out specifics - like 'Okay, I think I see how this could work...'"
              ]
            },
            old_code: {
              type: "string",
              description:
                "The exact code implementation found in the image. There should be no additional lines of code added, this should only contain the code that is visible from the images, regardless of correctness or any fixes you can make. Include every line of code that are visible in the image.  You should use the image that has the most recent, longest version of the code, making sure to combine multiple images if necessary."
            },
            new_code: {
              type: "string",
              description:
                "The improved code implementation with in-line comments only on lines of code that were changed"
            },
            time_complexity: {
              type: "string",
              description:
                "Time complexity with explanation, format as 'O(_) because _.' Importantly, if there were slight optimizations in the complexity that don't affect the overall complexity, MENTION THEM."
            },
            space_complexity: {
              type: "string",
              description:
                "Space complexity with explanation, format as 'O(_) because _' Importantly, if there were slight optimizations in the complexity that don't affect the overall complexity, MENTION THEM."
            }
          },
          required: [
            "thoughts",
            "old_code",
            "new_code",
            "time_complexity",
            "space_complexity"
          ]
        }
      }
    }
  ]

  // Prepare the payload for the API call (updated to new OpenAI format)
  const payload = {
    model: "gpt-4o",
    messages: messages,
    max_tokens: 4000,
    temperature: 0,
    tools: tools,
    tool_choice: { type: "function", function: { name: "provide_solution" } }
  }

  try {
    // Get AI configuration
    const aiConfig = getAIConfig()
    if (!aiConfig) {
      throw new Error('AI configuration not found. Please configure your AI settings.')
    }
    
    // Validate model supports vision for debug
    const selectedModel = aiConfig.model || "gpt-4o-mini"
    const visionSupportedModels = ['gpt-4o', 'gpt-4o-mini', 'gpt-4-vision-preview', 'gpt-4-turbo']
    
    let finalModel = selectedModel
    if (!visionSupportedModels.includes(selectedModel)) {
      console.log(`Debug: Model ${selectedModel} doesn't support vision. Switching to gpt-4o-mini`)
      finalModel = 'gpt-4o-mini'
    }
    
    console.log('Using AI config for debug:', {
      provider: aiConfig.provider,
      originalModel: aiConfig.model,
      finalModel: finalModel,
      hasApiKey: !!aiConfig.apiKey
    })

    // Validate messages and tools
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      throw new Error('Invalid messages structure for debug')
    }
    
    if (!tools || !Array.isArray(tools) || tools.length === 0) {
      throw new Error('Invalid tools structure for debug')
    }

    // Use AI service for completion request
    const aiService = getAIService()
    const aiServiceInstance = new aiService()
    
    const payload = {
      model: finalModel,
      messages: messages,
      tools: tools,
      tool_choice: { type: "function", function: { name: "provide_solution" } },
      max_tokens: 4000,
      temperature: 0
    }
    
    console.log('Sending debug request to OpenAI API...')

    const response = await aiServiceInstance.sendCompletionRequest(
      payload,
      aiConfig.provider,
      aiConfig.apiKey
    )
    
    console.log('Received debug response from OpenAI API')

    // Validate response structure
    if (!response || !response.choices || !Array.isArray(response.choices) || response.choices.length === 0) {
      throw new Error('Invalid response structure from debug API')
    }
    
    if (!response.choices[0].message) {
      throw new Error('No message in debug API response')
    }
    
    // Extract the function call arguments from the response (new format)
    const toolCall = response.choices[0].message.tool_calls?.[0]
    if (!toolCall || toolCall.type !== 'function') {
      console.error('Debug response structure:', JSON.stringify(response, null, 2))
      throw new Error('No function call found in debug response. The AI may not have used the required function.')
    }
    
    if (!toolCall.function || !toolCall.function.arguments) {
      throw new Error('Invalid function call structure in debug response')
    }
    
    const functionCallArguments = toolCall.function.arguments
    console.log('Debug function call arguments received:', functionCallArguments.substring(0, 200) + '...')

    // Parse and validate the response
    let parsedResponse: DebugSolutionResponse
    try {
      parsedResponse = JSON.parse(functionCallArguments) as DebugSolutionResponse
    } catch (parseError) {
      console.error('Failed to parse debug function arguments:', functionCallArguments)
      throw new Error('Invalid JSON in debug function call arguments')
    }
    
    // Validate required fields
    if (!parsedResponse.thoughts || !Array.isArray(parsedResponse.thoughts)) {
      throw new Error('Invalid debug response: missing thoughts')
    }
    
    if (!parsedResponse.old_code) {
      throw new Error('Invalid debug response: missing old_code')
    }
    
    if (!parsedResponse.new_code) {
      throw new Error('Invalid debug response: missing new_code')
    }
    
    console.log('Successfully processed debug solution')
    
    return parsedResponse
  } catch (error: any) {
    console.error('Error in debugSolutionResponses:', error)
    
    if (error.message?.includes("credits") || error.message?.includes("429")) {
      throw new Error(
        "API Key out of credits. Please refill your API credits and try again."
      )
    } else if (error.message?.includes("400") || error.message?.includes("Bad Request")) {
      throw new Error(
        "Invalid request format for debug. Please try again with a clearer image."
      )
    } else if (error.message?.includes("404")) {
      throw new Error(
        "API endpoint not found. Please check the model name and URL."
      )
    } else if (error.message?.includes("401") || error.message?.includes("Invalid API Key")) {
      throw new Error(
        "Authentication failed. Please check your API key in Settings."
      )
    } else {
      throw new Error(
        `Debug AI API error: ${error.message}`
      )
    }
  }
}
