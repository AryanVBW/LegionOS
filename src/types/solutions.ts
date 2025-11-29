export interface Solution {
  initial_thoughts: string[]
  thought_steps: string[]
  description: string
  code: string
}

export interface SolutionsResponse {
  [key: string]: Solution
}

export interface ProblemStatementData {
  problem_statement: string;
  input_format: {
    description: string;
    parameters: any[];
  };
  output_format: {
    description: string;
    type: string;
    subtype: string;
  };
  complexity: {
    time: string;
    space: string;
  };
  test_cases: any[];
  validation_type: string;
  difficulty: string;
  // New fields for MCQ and auto-answer functionality
  content_type: "coding_problem" | "mcq_question" | "true_false" | "short_answer" | "math_problem" | "general_question" | "instructional";
  has_question: boolean;
  question_text?: string;
  answer?: string;
  explanation?: string;
  confidence?: "high" | "medium" | "low";
  key_concepts?: string[];
}