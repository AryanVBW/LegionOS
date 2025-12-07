/**
 * Signup Page Component for Nexus-V
 * 
 * A modern, beautiful signup interface with form validation,
 * password strength indicator, and email verification flow.
 * Dark theme with glassmorphism to match app styling.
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
  ArrowRight,
  Github,
  Globe
} from 'lucide-react'

// Google Logo SVG Component
const GoogleLogo = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
)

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

  // Open the website for signup (for users who prefer web-based sign-up)
  const handleSignUpViaWebsite = () => {
    const websiteUrl = process.env.NODE_ENV === 'development' 
      ? 'http://localhost:3000' 
      : 'https://www.nexus-v.tech'
    const authUrl = `${websiteUrl}/auth/app-signin?return_to_app=true`
    window.electronAPI?.openExternal(authUrl)
  }

  const displayError = validationError || error

  // Verification pending screen
  if (verificationPending) {
    return (
      <div ref={contentRef} className="w-fit h-fit flex flex-col items-center justify-center p-1">
        <Card className="w-[400px] bg-black/85 backdrop-blur-xl border-white/15 shadow-2xl">
          <CardHeader className="space-y-3 text-center pb-2 border-b border-white/10">
            <div className="mx-auto w-16 h-16 bg-gradient-to-br from-emerald-500 to-green-600 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/25">
              <Mail className="w-8 h-8 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold text-white">
              Verify Your Email
            </CardTitle>
            <CardDescription className="text-white/70">
              We've sent a verification link to
            </CardDescription>
            <p className="font-medium text-white bg-white/10 px-3 py-2 rounded-lg border border-white/15">
              {email}
            </p>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="bg-blue-500/15 border border-blue-500/25 rounded-lg p-4 text-sm text-blue-300">
              <p className="font-medium mb-1 text-blue-200">Next steps:</p>
              <ol className="list-decimal list-inside space-y-1 text-blue-300/80">
                <li>Check your email inbox</li>
                <li>Click the verification link</li>
                <li>Return here to sign in</li>
              </ol>
            </div>

            <Button
              variant="outline"
              className="w-full bg-white/5 border-white/15 text-white hover:bg-white/10"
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
              className="w-full text-white/60 hover:text-white hover:bg-white/10"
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
    <div ref={contentRef} className="w-fit h-fit flex flex-col items-center justify-center p-1">
      <Card className="w-[400px] bg-black/85 backdrop-blur-xl border-white/15 shadow-2xl">
        <CardHeader className="space-y-3 text-center pb-2 border-b border-white/10">
          <div className="mx-auto w-28 h-28 rounded-2xl overflow-hidden transform hover:scale-105 transition-transform">
            <iframe
              src="https://my.spline.design/liquidring-PGc8zQXZyDUpVFvWNgohNZnv"
              frameBorder="0"
              width="100%"
              height="100%"
              className="pointer-events-none"
              title="Nexus-V Logo"
            />
          </div>
          <CardTitle className="text-2xl font-bold text-white">
            Create Account
          </CardTitle>
          <CardDescription className="text-white/70">
            Join Nexus-V and unlock powerful AI features
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pt-4">
          {/* OAuth Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              className="h-11 bg-white/5 border-white/15 hover:bg-white/10 hover:border-white/25 transition-all flex items-center justify-center gap-2"
              onClick={() => handleOAuthSignup('google')}
              disabled={isLoading}
            >
              <GoogleLogo />
              <span className="text-white/80 text-sm">Google</span>
            </Button>
            <Button
              variant="outline"
              className="h-11 bg-white/5 border-white/15 hover:bg-white/10 hover:border-white/25 transition-all flex items-center justify-center gap-2"
              onClick={() => handleOAuthSignup('github')}
              disabled={isLoading}
            >
              <Github className="w-5 h-5 text-white" />
              <span className="text-white/80 text-sm">GitHub</span>
            </Button>
          </div>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-white/15" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-black/85 px-2 text-white/50">or sign up with email</span>
            </div>
          </div>

          {/* Signup Form */}
          <form onSubmit={handleSignup} className="space-y-3">
            {/* Full Name */}
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
              <Input
                type="text"
                placeholder="Full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="pl-10 h-11 bg-white/5 border-white/15 text-white placeholder:text-white/40 focus:bg-white/10 focus:border-blue-500/50 transition-colors"
                disabled={isLoading}
              />
            </div>

            {/* Email */}
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
              <Input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10 h-11 bg-white/5 border-white/15 text-white placeholder:text-white/40 focus:bg-white/10 focus:border-blue-500/50 transition-colors"
                disabled={isLoading}
              />
            </div>

            {/* Password */}
            <div className="space-y-2">
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                <Input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 pr-10 h-11 bg-white/5 border-white/15 text-white placeholder:text-white/40 focus:bg-white/10 focus:border-blue-500/50 transition-colors"
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-colors"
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
                        className={`h-1.5 flex-1 rounded-full transition-colors ${index < passwordStrength.score
                          ? strengthColors[passwordStrength.score - 1]
                          : 'bg-white/20'
                          }`}
                      />
                    ))}
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-white/60">
                      {passwordStrength.score > 0 && strengthLabels[passwordStrength.score - 1]}
                    </span>
                    <div className="flex gap-1">
                      {passwordStrength.feedback.slice(0, 2).map((item, i) => (
                        <span key={i} className="text-xs text-white/40 flex items-center gap-1">
                          <XCircle className="w-3 h-3 text-white/30" />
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
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
              <Input
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="Confirm password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="pl-10 pr-10 h-11 bg-white/5 border-white/15 text-white placeholder:text-white/40 focus:bg-white/10 focus:border-blue-500/50 transition-colors"
                disabled={isLoading}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-colors"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
              {confirmPassword && password === confirmPassword && (
                <CheckCircle2 className="absolute right-10 top-1/2 -translate-y-1/2 w-4 h-4 text-green-400" />
              )}
            </div>

            {/* Error Display */}
            {displayError && (
              <div className="flex items-center gap-2 p-3 bg-red-500/15 border border-red-500/25 rounded-lg text-red-300 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{displayError}</span>
              </div>
            )}

            {/* Submit Button */}
            <Button
              type="submit"
              className="w-full h-11 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-medium shadow-lg shadow-blue-500/25 transition-all"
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
          <p className="text-xs text-white/50 text-center">
            By signing up, you agree to our{' '}
            <button
              type="button"
              onClick={() => window.electronAPI?.openExternal('https://nexus-v.tech/terms')}
              className="text-blue-400 hover:underline"
            >
              Terms of Service
            </button>
            {' '}and{' '}
            <button
              type="button"
              onClick={() => window.electronAPI?.openExternal('https://nexus-v.tech/privacy')}
              className="text-blue-400 hover:underline"
            >
              Privacy Policy
            </button>
          </p>

          {/* Divider */}
          <div className="relative pt-2">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-white/15" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-black/85 px-2 text-white/50">or</span>
            </div>
          </div>

          {/* Sign up via Website Button */}
          <Button
            type="button"
            variant="outline"
            className="w-full h-11 bg-white/5 border-white/15 hover:bg-white/10 hover:border-white/25 transition-all flex items-center justify-center gap-2"
            onClick={handleSignUpViaWebsite}
            disabled={isLoading}
          >
            <Globe className="w-4 h-4 text-blue-400" />
            <span className="text-white/80 text-sm">Sign up via Website</span>
          </Button>
        </CardContent>

        <CardFooter className="flex flex-col items-center pt-4 pb-6 border-t border-white/10">
          <p className="text-sm text-white/60">
            Already have an account?{' '}
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="font-medium text-blue-400 hover:text-blue-300 transition-colors"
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
