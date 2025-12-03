/**
 * UpdateBackground3D - WebGL 3D Background Animation
 * 
 * Creates stunning 3D particle effects and animations for the update modal.
 * Uses pure WebGL for performance without external dependencies.
 */

import React, { useRef, useEffect, useCallback } from 'react'

interface UpdateBackground3DProps {
  mode: 'checking' | 'available' | 'mandatory' | 'downloading' | 'ready' | 'error'
  progress?: number
}

// Vertex shader for particles
const vertexShaderSource = `
  attribute vec3 aPosition;
  attribute vec3 aVelocity;
  attribute float aSize;
  attribute float aLife;
  attribute vec3 aColor;
  
  uniform float uTime;
  uniform float uProgress;
  uniform mat4 uProjection;
  uniform mat4 uView;
  
  varying vec3 vColor;
  varying float vLife;
  varying float vDistance;
  
  void main() {
    float life = mod(aLife + uTime * 0.3, 1.0);
    vLife = life;
    vColor = aColor;
    
    vec3 pos = aPosition;
    pos += aVelocity * life * 2.0;
    pos.y += sin(uTime + aPosition.x * 2.0) * 0.1;
    pos.x += cos(uTime * 0.5 + aPosition.z * 2.0) * 0.1;
    
    // Spiral effect based on progress
    float angle = uTime * 0.5 + length(aPosition.xy) * 3.0;
    float radius = length(aPosition.xy) * (1.0 + uProgress * 0.5);
    pos.x = cos(angle) * radius;
    pos.y = sin(angle) * radius;
    
    vec4 viewPos = uView * vec4(pos, 1.0);
    vDistance = -viewPos.z;
    
    gl_Position = uProjection * viewPos;
    gl_PointSize = aSize * (1.0 - life * 0.5) * (300.0 / vDistance);
  }
`

// Fragment shader for particles
const fragmentShaderSource = `
  precision mediump float;
  
  varying vec3 vColor;
  varying float vLife;
  varying float vDistance;
  
  void main() {
    vec2 center = gl_PointCoord - vec2(0.5);
    float dist = length(center);
    
    if (dist > 0.5) discard;
    
    float alpha = 1.0 - smoothstep(0.0, 0.5, dist);
    alpha *= (1.0 - vLife * 0.8);
    
    // Glow effect
    vec3 glow = vColor * (1.0 + (1.0 - dist * 2.0) * 0.5);
    
    gl_FragColor = vec4(glow, alpha * 0.8);
  }
`

// Vertex shader for rings
const ringVertexShader = `
  attribute vec2 aPosition;
  
  uniform float uTime;
  uniform float uScale;
  uniform float uRotation;
  
  varying vec2 vUv;
  
  void main() {
    vUv = aPosition;
    
    float c = cos(uRotation);
    float s = sin(uRotation);
    mat2 rot = mat2(c, -s, s, c);
    
    vec2 pos = rot * aPosition * uScale;
    gl_Position = vec4(pos, 0.0, 1.0);
  }
`

// Fragment shader for rings
const ringFragmentShader = `
  precision mediump float;
  
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uProgress;
  
  varying vec2 vUv;
  
  void main() {
    float dist = length(vUv);
    
    // Ring effect
    float ring1 = smoothstep(0.35, 0.36, dist) - smoothstep(0.38, 0.39, dist);
    float ring2 = smoothstep(0.45, 0.46, dist) - smoothstep(0.48, 0.49, dist);
    float ring3 = smoothstep(0.55, 0.56, dist) - smoothstep(0.58, 0.59, dist);
    
    // Animated dash pattern
    float angle = atan(vUv.y, vUv.x);
    float dash = sin(angle * 20.0 + uTime * 3.0) * 0.5 + 0.5;
    
    // Progress arc for ring1
    float progressAngle = uProgress * 6.28318 - 1.5708;
    float currentAngle = angle + 3.14159;
    float progressMask = step(currentAngle, progressAngle + 3.14159);
    
    float rings = ring1 * dash * progressMask + ring2 * (1.0 - dash) * 0.5 + ring3 * dash * 0.3;
    
    // Glow
    float glow = exp(-dist * 3.0) * 0.3;
    
    vec3 color = uColor * (rings + glow);
    float alpha = rings * 0.9 + glow;
    
    gl_FragColor = vec4(color, alpha);
  }
`

const createShader = (gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null => {
  const shader = gl.createShader(type)
  if (!shader) return null
  
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('Shader compile error:', gl.getShaderInfoLog(shader))
    gl.deleteShader(shader)
    return null
  }
  
  return shader
}

const createProgram = (gl: WebGLRenderingContext, vertexShader: WebGLShader, fragmentShader: WebGLShader): WebGLProgram | null => {
  const program = gl.createProgram()
  if (!program) return null
  
  gl.attachShader(program, vertexShader)
  gl.attachShader(program, fragmentShader)
  gl.linkProgram(program)
  
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Program link error:', gl.getProgramInfoLog(program))
    gl.deleteProgram(program)
    return null
  }
  
  return program
}

const getModeColors = (mode: string): { primary: number[], secondary: number[], tertiary: number[] } => {
  switch (mode) {
    case 'checking':
      return {
        primary: [0.4, 0.6, 1.0],
        secondary: [0.6, 0.4, 1.0],
        tertiary: [0.3, 0.8, 1.0]
      }
    case 'mandatory':
    case 'error':
      return {
        primary: [1.0, 0.6, 0.2],
        secondary: [1.0, 0.3, 0.3],
        tertiary: [1.0, 0.8, 0.3]
      }
    case 'downloading':
      return {
        primary: [0.3, 0.8, 1.0],
        secondary: [0.4, 0.6, 1.0],
        tertiary: [0.2, 1.0, 0.8]
      }
    case 'ready':
      return {
        primary: [0.3, 1.0, 0.5],
        secondary: [0.2, 0.8, 0.4],
        tertiary: [0.5, 1.0, 0.3]
      }
    default: // available
      return {
        primary: [0.4, 0.6, 1.0],
        secondary: [0.5, 0.3, 1.0],
        tertiary: [0.3, 0.8, 0.9]
      }
  }
}

export const UpdateBackground3D: React.FC<UpdateBackground3DProps> = ({ mode, progress = 0 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number>()
  const glRef = useRef<WebGLRenderingContext | null>(null)
  const programsRef = useRef<{ particles?: WebGLProgram; rings?: WebGLProgram }>({})
  const buffersRef = useRef<{ particles?: WebGLBuffer; rings?: WebGLBuffer }>({})
  const startTimeRef = useRef<number>(Date.now())
  
  const initWebGL = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return false
    
    const gl = canvas.getContext('webgl', { 
      alpha: true, 
      antialias: true,
      premultipliedAlpha: false 
    })
    if (!gl) return false
    
    glRef.current = gl
    
    // Create particle program
    const particleVS = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource)
    const particleFS = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource)
    if (particleVS && particleFS) {
      programsRef.current.particles = createProgram(gl, particleVS, particleFS) || undefined
    }
    
    // Create ring program
    const ringVS = createShader(gl, gl.VERTEX_SHADER, ringVertexShader)
    const ringFS = createShader(gl, gl.FRAGMENT_SHADER, ringFragmentShader)
    if (ringVS && ringFS) {
      programsRef.current.rings = createProgram(gl, ringVS, ringFS) || undefined
    }
    
    // Create particle data
    const particleCount = 200
    const particleData = new Float32Array(particleCount * 11) // pos(3) + vel(3) + size(1) + life(1) + color(3)
    
    for (let i = 0; i < particleCount; i++) {
      const idx = i * 11
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const r = 0.5 + Math.random() * 1.5
      
      // Position (spherical distribution)
      particleData[idx] = r * Math.sin(phi) * Math.cos(theta)
      particleData[idx + 1] = r * Math.sin(phi) * Math.sin(theta)
      particleData[idx + 2] = r * Math.cos(phi) - 2
      
      // Velocity
      particleData[idx + 3] = (Math.random() - 0.5) * 0.2
      particleData[idx + 4] = (Math.random() - 0.5) * 0.2
      particleData[idx + 5] = (Math.random() - 0.5) * 0.2
      
      // Size
      particleData[idx + 6] = 2 + Math.random() * 4
      
      // Life offset
      particleData[idx + 7] = Math.random()
      
      // Color variation
      particleData[idx + 8] = 0.8 + Math.random() * 0.2
      particleData[idx + 9] = 0.8 + Math.random() * 0.2
      particleData[idx + 10] = 0.8 + Math.random() * 0.2
    }
    
    const particleBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, particleBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, particleData, gl.STATIC_DRAW)
    buffersRef.current.particles = particleBuffer || undefined
    
    // Create ring quad
    const ringData = new Float32Array([
      -1, -1,
       1, -1,
      -1,  1,
       1,  1
    ])
    
    const ringBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, ringBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, ringData, gl.STATIC_DRAW)
    buffersRef.current.rings = ringBuffer || undefined
    
    return true
  }, [])
  
  const render = useCallback(() => {
    const gl = glRef.current
    const canvas = canvasRef.current
    if (!gl || !canvas) return
    
    const time = (Date.now() - startTimeRef.current) / 1000
    const colors = getModeColors(mode)
    
    // Resize canvas if needed
    const dpr = window.devicePixelRatio || 1
    const displayWidth = canvas.clientWidth * dpr
    const displayHeight = canvas.clientHeight * dpr
    
    if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
      canvas.width = displayWidth
      canvas.height = displayHeight
      gl.viewport(0, 0, displayWidth, displayHeight)
    }
    
    // Clear
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    
    // Draw rings
    const ringProgram = programsRef.current.rings
    const ringBuffer = buffersRef.current.rings
    if (ringProgram && ringBuffer) {
      gl.useProgram(ringProgram)
      gl.bindBuffer(gl.ARRAY_BUFFER, ringBuffer)
      
      const posLoc = gl.getAttribLocation(ringProgram, 'aPosition')
      gl.enableVertexAttribArray(posLoc)
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)
      
      gl.uniform1f(gl.getUniformLocation(ringProgram, 'uTime'), time)
      gl.uniform1f(gl.getUniformLocation(ringProgram, 'uProgress'), progress)
      
      // Draw multiple rings with different scales and rotations
      for (let i = 0; i < 3; i++) {
        const scale = 0.6 + i * 0.15
        const rotation = time * (0.2 + i * 0.1) * (i % 2 === 0 ? 1 : -1)
        const color = i === 0 ? colors.primary : i === 1 ? colors.secondary : colors.tertiary
        
        gl.uniform1f(gl.getUniformLocation(ringProgram, 'uScale'), scale)
        gl.uniform1f(gl.getUniformLocation(ringProgram, 'uRotation'), rotation)
        gl.uniform3fv(gl.getUniformLocation(ringProgram, 'uColor'), color)
        
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
    }
    
    // Draw particles
    const particleProgram = programsRef.current.particles
    const particleBuffer = buffersRef.current.particles
    if (particleProgram && particleBuffer) {
      gl.useProgram(particleProgram)
      gl.bindBuffer(gl.ARRAY_BUFFER, particleBuffer)
      
      const stride = 11 * 4 // 11 floats * 4 bytes
      
      const posLoc = gl.getAttribLocation(particleProgram, 'aPosition')
      const velLoc = gl.getAttribLocation(particleProgram, 'aVelocity')
      const sizeLoc = gl.getAttribLocation(particleProgram, 'aSize')
      const lifeLoc = gl.getAttribLocation(particleProgram, 'aLife')
      const colorLoc = gl.getAttribLocation(particleProgram, 'aColor')
      
      gl.enableVertexAttribArray(posLoc)
      gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, stride, 0)
      
      gl.enableVertexAttribArray(velLoc)
      gl.vertexAttribPointer(velLoc, 3, gl.FLOAT, false, stride, 12)
      
      gl.enableVertexAttribArray(sizeLoc)
      gl.vertexAttribPointer(sizeLoc, 1, gl.FLOAT, false, stride, 24)
      
      gl.enableVertexAttribArray(lifeLoc)
      gl.vertexAttribPointer(lifeLoc, 1, gl.FLOAT, false, stride, 28)
      
      gl.enableVertexAttribArray(colorLoc)
      gl.vertexAttribPointer(colorLoc, 3, gl.FLOAT, false, stride, 32)
      
      // Create projection matrix (perspective)
      const aspect = canvas.width / canvas.height
      const fov = Math.PI / 4
      const near = 0.1
      const far = 100
      const f = 1 / Math.tan(fov / 2)
      
      const projection = new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) / (near - far), -1,
        0, 0, (2 * far * near) / (near - far), 0
      ])
      
      // Create view matrix (simple translation)
      const view = new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, -3, 1
      ])
      
      gl.uniformMatrix4fv(gl.getUniformLocation(particleProgram, 'uProjection'), false, projection)
      gl.uniformMatrix4fv(gl.getUniformLocation(particleProgram, 'uView'), false, view)
      gl.uniform1f(gl.getUniformLocation(particleProgram, 'uTime'), time)
      gl.uniform1f(gl.getUniformLocation(particleProgram, 'uProgress'), progress)
      
      gl.drawArrays(gl.POINTS, 0, 200)
    }
    
    animationRef.current = requestAnimationFrame(render)
  }, [mode, progress])
  
  useEffect(() => {
    if (initWebGL()) {
      render()
    }
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [initWebGL, render])
  
  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ opacity: 0.8 }}
    />
  )
}

export default UpdateBackground3D
