/**
 * Forgot Password Page Component for Nexus-V
 * 
 * Handles password reset flow with email verification.
 * Dark theme with glassmorphism to match app styling.
 */

import React, { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '../ui/card'
import {
  Mail,
  Loader2,
  AlertCircle,
  ArrowLeft,
  KeyRound,
  CheckCircle2
} from 'lucide-react'

interface ForgotPasswordPageProps {
  onBackToLogin: () => void
}

const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({ onBackToLogin }) => {
  const { resetPassword, isLoading, error, clearError } = useAuth()

  const [email, setEmail] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)
  const [emailSent, setEmailSent] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)

  const contentRef = useRef<HTMLDivElement>(null)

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
  }, [emailSent])

  // Clear errors when email changes
  useEffect(() => {
    if (error) clearError()
    setValidationError(null)
  }, [email])

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [resendCooldown])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email.trim()) {
      setValidationError('Email is required')
      return
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setValidationError('Please enter a valid email address')
      return
    }

    const result = await resetPassword(email)
    if (result.success) {
      setEmailSent(true)
      setResendCooldown(60)
    }
  }

  const handleResend = async () => {
    if (resendCooldown > 0) return

    const result = await resetPassword(email)
    if (result.success) {
      setResendCooldown(60)
    }
  }

  const displayError = validationError || error

  // Email sent confirmation screen
  if (emailSent) {
    return (
      <div ref={contentRef} className="w-fit h-fit flex flex-col items-center justify-center p-1">
        <Card className="w-[380px] bg-black/85 backdrop-blur-xl border-white/15 shadow-2xl">
          <CardHeader className="space-y-3 text-center pb-2 border-b border-white/10">
            <div className="mx-auto w-16 h-16 bg-gradient-to-br from-emerald-500 to-green-600 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/25">
              <CheckCircle2 className="w-8 h-8 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold text-white">
              Check Your Email
            </CardTitle>
            <CardDescription className="text-white/70">
              We've sent password reset instructions to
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
                <li>Click the reset password link</li>
                <li>Create a new password</li>
              </ol>
            </div>

            <p className="text-xs text-white/50 text-center">
              Didn't receive the email? Check your spam folder or try again.
            </p>

            <Button
              variant="outline"
              className="w-full bg-white/5 border-white/15 text-white hover:bg-white/10"
              onClick={handleResend}
              disabled={resendCooldown > 0 || isLoading}
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              {resendCooldown > 0
                ? `Resend in ${resendCooldown}s`
                : 'Resend email'}
            </Button>

            <Button
              variant="ghost"
              className="w-full text-white/60 hover:text-white hover:bg-white/10"
              onClick={onBackToLogin}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Sign In
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div ref={contentRef} className="w-fit h-fit flex flex-col items-center justify-center p-1">
      <Card className="w-[380px] bg-black/85 backdrop-blur-xl border-white/15 shadow-2xl">
        <CardHeader className="space-y-3 text-center pb-2 border-b border-white/10">
          <div className="mx-auto w-16 h-16 bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-lg shadow-amber-500/25">
            <KeyRound className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold text-white">
            Reset Password
          </CardTitle>
          <CardDescription className="text-white/70">
            Enter your email and we'll send you instructions to reset your password
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pt-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
              <Input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10 h-11 bg-white/5 border-white/15 text-white placeholder:text-white/40 focus:bg-white/10 focus:border-amber-500/50 transition-colors"
                disabled={isLoading}
                autoFocus
              />
            </div>

            {/* Error Display */}
            {displayError && (
              <div className="flex items-center gap-2 p-3 bg-red-500/15 border border-red-500/25 rounded-lg text-red-300 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{displayError}</span>
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-11 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-medium shadow-lg shadow-amber-500/25 transition-all"
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                'Send Reset Instructions'
              )}
            </Button>
          </form>

          <Button
            variant="ghost"
            className="w-full text-white/60 hover:text-white hover:bg-white/10"
            onClick={onBackToLogin}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Sign In
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

export default ForgotPasswordPage
