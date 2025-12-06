/**
 * Signup Page Component for Nexus-V
 * 
 * A modern, beautiful signup interface with form validation,
 * password strength indicator, and email verification flow.
 */

import React, { useState, useEffect, useRef, useMemo } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter
} from '../ui/card'
import { 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  Loader2, 
  AlertCircle,
  User,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
  Github,
  Chrome,
  Apple
} from 'lucide-react'

interface SignupPageProps {
  onSwitchToLogin: () => void
  onSignupSuccess?: () => void
}

// Password strength checker
const checkPasswordStrength = (password: string): { score: number; feedback: string[] } => {
  const feedback: string[] = []
  let score = 0

  if (password.length >= 8) {
    score += 1
  } else {
    feedback.push('At least 8 characters')
  }

  if (/[a-z]/.test(password)) {
    score += 1
  } else {
    feedback.push('One lowercase letter')
  }

  if (/[A-Z]/.test(password)) {
    score += 1
  } else {
    feedback.push('One uppercase letter')
  }

  if (/[0-9]/.test(password)) {
    score += 1
  } else {
    feedback.push('One number')
  }

  if (/[^a-zA-Z0-9]/.test(password)) {
    score += 1
  } else {
    feedback.push('One special character')
  }

  return { score, feedback }
}

const SignupPage: React.FC<SignupPageProps> = ({ 
  onSwitchToLogin,
  onSignupSuccess 
}) => {
  const { signUp, signInWithOAuth, resendVerificationEmail, isLoading, error, clearError } = useAuth()
  
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [verificationPending, setVerificationPending] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  
  const contentRef = useRef<HTMLDivElement>(null)

  // Password strength
  const passwordStrength = useMemo(() => checkPasswordStrength(password), [password])
  const strengthColors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-lime-500', 'bg-green-500']
  const strengthLabels = ['Very Weak', 'Weak', 'Fair', 'Good', 'Strong']

  // Update window dimensions
  useEffect(() => {
    const updateDimensions = () => {
      if (contentRef.current) {
        const height = contentRef.current.scrollHeight
        const width = contentRef.current.scrollWidth
        window.electronAPI?.updateContentDimensions({ width, height })
      }
    }

    const resizeObserver = new ResizeObserver(updateDimensions)
    if (contentRef.current) {
      resizeObserver.observe(contentRef.current)
    }
    updateDimensions()

    return () => resizeObserver.disconnect()
  }, [verificationPending, password])

  // Clear errors when inputs change
  useEffect(() => {
    if (error) clearError()
    setValidationError(null)
  }, [fullName, email, password, confirmPassword])

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [resendCooldown])

  const validateForm = (): boolean => {
    if (!fullName.trim()) {
      setValidationError('Full name is required')
      return false
    }
    if (fullName.trim().length < 2) {
      setValidationError('Name must be at least 2 characters')
      return false
    }
    if (!email.trim()) {
      setValidationError('Email is required')
      return false
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setValidationError('Please enter a valid email address')
      return false
    }
    if (!password) {
      setValidationError('Password is required')
      return false
    }
    if (password.length < 6) {
      setValidationError('Password must be at least 6 characters')
      return false
    }
    if (passwordStrength.score < 3) {
      setValidationError('Please choose a stronger password')
      return false
    }
    if (password !== confirmPassword) {
      setValidationError('Passwords do not match')
      return false
    }
    return true
  }

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm()) return

    const result = await signUp(email, password, fullName.trim())
    
    if (result.success) {
      if (result.needsVerification) {
        setVerificationPending(true)
      } else {
        onSignupSuccess?.()
      }
    }
  }

  const handleResendVerification = async () => {
    if (resendCooldown > 0) return
    
    const result = await resendVerificationEmail(email)
    if (result.success) {
      setResendCooldown(60)
    }
  }

  const handleOAuthSignup = async (provider: 'google' | 'github' | 'apple') => {
    await signInWithOAuth(provider)
  }

  const displayError = validationError || error

  // Verification pending screen
  if (verificationPending) {
    return (
      <div ref={contentRef} className="w-fit h-fit flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl p-1">
        <Card className="w-[400px] shadow-xl border-0 bg-white/80 backdrop-blur-sm">
          <CardHeader className="space-y-3 text-center pb-2">
            <div className="mx-auto w-16 h-16 bg-gradient-to-br from-emerald-400 to-green-500 rounded-2xl flex items-center justify-center shadow-lg">
              <Mail className="w-8 h-8 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold bg-gradient-to-r from-emerald-600 to-green-600 bg-clip-text text-transparent">
              Verify Your Email
            </CardTitle>
            <CardDescription className="text-gray-600">
              We've sent a verification link to
            </CardDescription>
            <p className="font-medium text-gray-800 bg-gray-100 px-3 py-2 rounded-lg">
              {email}
            </p>
          </CardHeader>
          <CardContent className="space-y-4 pt-2">
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 text-sm text-blue-700">
              <p className="font-medium mb-1">Next steps:</p>
              <ol className="list-decimal list-inside space-y-1 text-blue-600">
                <li>Check your email inbox</li>
                <li>Click the verification link</li>
                <li>Return here to sign in</li>
              </ol>
            </div>

            <Button
              variant="outline"
              className="w-full"
              onClick={handleResendVerification}
              disabled={resendCooldown > 0 || isLoading}
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              {resendCooldown > 0 
                ? `Resend in ${resendCooldown}s` 
                : 'Resend verification email'}
            </Button>

            <Button
              variant="ghost"
              className="w-full text-gray-600"
              onClick={onSwitchToLogin}
            >
              Back to Sign In
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div ref={contentRef} className="w-fit h-fit flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl p-1">
      <Card className="w-[400px] shadow-xl border-0 bg-white/80 backdrop-blur-sm">
        <CardHeader className="space-y-3 text-center pb-2">
          <div className="mx-auto w-16 h-16 bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg transform hover:scale-105 transition-transform">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">
            Create Account
          </CardTitle>
          <CardDescription className="text-gray-600">
            Join Nexus-V and unlock powerful AI features
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pt-2">
          {/* OAuth Buttons */}
          <div className="grid grid-cols-3 gap-3">
            <Button
              variant="outline"
              className="h-11 hover:bg-gray-50 hover:border-gray-300 transition-all"
              onClick={() => handleOAuthSignup('google')}
              disabled={isLoading}
            >
              <Chrome className="w-5 h-5 text-red-500" />
            </Button>
            <Button
              variant="outline"
              className="h-11 hover:bg-gray-50 hover:border-gray-300 transition-all"
              onClick={() => handleOAuthSignup('github')}
              disabled={isLoading}
            >
              <Github className="w-5 h-5" />
            </Button>
            <Button
              variant="outline"
              className="h-11 hover:bg-gray-50 hover:border-gray-300 transition-all"
              onClick={() => handleOAuthSignup('apple')}
              disabled={isLoading}
            >
              <Apple className="w-5 h-5" />
            </Button>
          </div>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2 text-gray-500">or sign up with email</span>
            </div>
          </div>

          {/* Signup Form */}
          <form onSubmit={handleSignup} className="space-y-3">
            {/* Full Name */}
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                type="text"
                placeholder="Full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="pl-10 h-11 bg-gray-50/50 border-gray-200 focus:bg-white transition-colors"
                disabled={isLoading}
              />
            </div>

            {/* Email */}
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10 h-11 bg-gray-50/50 border-gray-200 focus:bg-white transition-colors"
                disabled={isLoading}
              />
            </div>

            {/* Password */}
            <div className="space-y-2">
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 pr-10 h-11 bg-gray-50/50 border-gray-200 focus:bg-white transition-colors"
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Password Strength Indicator */}
              {password && (
                <div className="space-y-2">
                  <div className="flex gap-1">
                    {[0, 1, 2, 3, 4].map((index) => (
                      <div
                        key={index}
                        className={`h-1.5 flex-1 rounded-full transition-colors ${
                          index < passwordStrength.score 
                            ? strengthColors[passwordStrength.score - 1] 
                            : 'bg-gray-200'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-gray-500">
                      {passwordStrength.score > 0 && strengthLabels[passwordStrength.score - 1]}
                    </span>
                    <div className="flex gap-1">
                      {passwordStrength.feedback.slice(0, 2).map((item, i) => (
                        <span key={i} className="text-xs text-gray-400 flex items-center gap-1">
                          <XCircle className="w-3 h-3 text-gray-300" />
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="Confirm password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="pl-10 pr-10 h-11 bg-gray-50/50 border-gray-200 focus:bg-white transition-colors"
                disabled={isLoading}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
              {confirmPassword && password === confirmPassword && (
                <CheckCircle2 className="absolute right-10 top-1/2 -translate-y-1/2 w-4 h-4 text-green-500" />
              )}
            </div>

            {/* Error Display */}
            {displayError && (
              <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-100 rounded-lg text-red-600 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{displayError}</span>
              </div>
            )}

            {/* Submit Button */}
            <Button
              type="submit"
              className="w-full h-11 bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white font-medium shadow-lg shadow-violet-500/25 transition-all"
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  Create Account
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </form>

          {/* Terms */}
          <p className="text-xs text-gray-500 text-center">
            By signing up, you agree to our{' '}
            <button 
              type="button"
              onClick={() => window.electronAPI?.openExternal('https://nexus-v.tech/terms')}
              className="text-violet-600 hover:underline"
            >
              Terms of Service
            </button>
            {' '}and{' '}
            <button 
              type="button"
              onClick={() => window.electronAPI?.openExternal('https://nexus-v.tech/privacy')}
              className="text-violet-600 hover:underline"
            >
              Privacy Policy
            </button>
          </p>
        </CardContent>

        <CardFooter className="flex flex-col items-center pt-2 pb-6">
          <p className="text-sm text-gray-600">
            Already have an account?{' '}
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="font-medium text-violet-600 hover:text-violet-700 transition-colors"
            >
              Sign in
            </button>
          </p>
        </CardFooter>
      </Card>
    </div>
  )
}

export default SignupPage
