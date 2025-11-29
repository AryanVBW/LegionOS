import { useState, useRef, useEffect } from "react"
import { Input } from "./ui/input"
import { Button } from "./ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter
} from "./ui/card"

interface RegisterFormProps {
  onRegister: (userData: { username: string; password: string; email: string }) => Promise<void>
  onLoginRedirect: () => void
  registerError: string | null
}

const RegisterForm: React.FC<RegisterFormProps> = ({ onRegister, onLoginRedirect, registerError }) => {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Height update logic
    const updateDimensions = () => {
      if (contentRef.current) {
        let contentHeight = contentRef.current.scrollHeight
        const contentWidth = contentRef.current.scrollWidth
        window.electronAPI.updateContentDimensions({
          width: contentWidth,
          height: contentHeight
        })
      }
    }

    // Initialize resize observer
    const resizeObserver = new ResizeObserver(updateDimensions)
    if (contentRef.current) {
      resizeObserver.observe(contentRef.current)
    }
    updateDimensions()

    return () => {
      resizeObserver.disconnect()
    }
  }, [])

  const validateForm = (): boolean => {
    if (!username.trim()) {
      setValidationError("Username is required")
      return false
    }
    if (!email.trim()) {
      setValidationError("Email is required")
      return false
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setValidationError("Please enter a valid email address")
      return false
    }
    if (password.length < 6) {
      setValidationError("Password must be at least 6 characters long")
      return false
    }
    if (password !== confirmPassword) {
      setValidationError("Passwords do not match")
      return false
    }
    setValidationError(null)
    return true
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (validateForm()) {
      setIsLoading(true)
      try {
        await onRegister({ 
          username: username.trim(), 
          password: password.trim(),
          email: email.trim()
        })
      } finally {
        setIsLoading(false)
      }
    }
  }

  const handleOpenLink = (url: string) => {
    window.electronAPI.openExternal(url)
  }

  return (
    <div
      ref={contentRef}
      className="w-fit h-fit flex flex-col items-center justify-center bg-gray-50 rounded-xl"
    >
      <Card>
        <CardHeader className="space-y-2">
          <CardTitle className="text-2xl font-semibold text-center">
            Create Account
          </CardTitle>
          <CardDescription className="text-center text-gray-500">
            Sign up for a new Nexus-V account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-2">
              <Input
                type="text"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <Input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <Input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <Input
                type="password"
                placeholder="Confirm Password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full"
              />
            </div>
            {validationError && (
              <div className="text-red-500 text-sm">{validationError}</div>
            )}
            {registerError && (
              <div className="text-red-500 text-sm">{registerError}</div>
            )}
            <Button
              type="submit"
              className="w-full font-medium"
              disabled={isLoading}
            >
              {isLoading ? "Registering..." : "Register"}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex flex-col items-center space-y-2">
          <p className="text-sm text-gray-500">
            Already have an account?{" "}
            <button
              type="button"
              onClick={onLoginRedirect}
              className="text-blue-500 hover:underline"
            >
              Login here
            </button>
          </p>
          <p className="text-gray-400 text-xs text-center">
            Built and Produced by{" "}
            <button
              onClick={() =>
                handleOpenLink("https://github.com/The-Nexus-V/nexus-v")
              }
              className="text-gray-400 hover:text-gray-600 underline"
            >
              The-Nexus-V and AryanVBW
            </button>
          </p>
        </CardFooter>
      </Card>
    </div>
  )
}

export default RegisterForm
