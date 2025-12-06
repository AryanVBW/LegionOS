/**
 * Login Page Component for Nexus-V
 * 
 * A modern, beautiful login interface with email/password and OAuth support.
 * Features smooth animations, form validation, and responsive design.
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
  Github,
  Chrome,
  Apple,
  Sparkles,
  ArrowRight
} from 'lucide-react'

interface LoginPageProps {
  onSwitchToSignup: () => void
  onForgotPassword: () => void
  onLoginSuccess?: () => void
}

const LoginPage: React.FC<LoginPageProps> = ({ 
  onSwitchToSignup, 
  onForgotPassword,
  onLoginSuccess 
}) => {
  const { signIn, signInWithOAuth, signInWithMagicLink, isLoading, error, clearError } = useAuth()
  
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [magicLinkSent, setMagicLinkSent] = useState(false)
  const [showMagicLink, setShowMagicLink] = useState(false)
  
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
  }, [showMagicLink, magicLinkSent])

  // Clear errors when inputs change
  useEffect(() => {
    if (error) clearError()
    setValidationError(null)
  }, [email, password])

  const validateForm = (): boolean => {
    if (!email.trim()) {
      setValidationError('Email is required')
      return false
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setValidationError('Please enter a valid email address')
      return false
    }
    if (!showMagicLink && !password) {
      setValidationError('Password is required')
      return false
    }
    if (!showMagicLink && password.length < 6) {
      setValidationError('Password must be at least 6 characters')
      return false
    }
    return true
  }

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm()) return

    const result = await signIn(email, password)
    if (result.success) {
      onLoginSuccess?.()
    }
  }

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email)) {
      setValidationError('Please enter a valid email address')
      return
    }

    const result = await signInWithMagicLink(email)
    if (result.success) {
      setMagicLinkSent(true)
    }
  }

  const handleOAuthLogin = async (provider: 'google' | 'github' | 'apple') => {
    await signInWithOAuth(provider)
  }

  const displayError = validationError || error

  if (magicLinkSent) {
    return (
      <div ref={contentRef} className="w-fit h-fit flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl p-1">
        <Card className="w-[380px] shadow-xl border-0 bg-white/80 backdrop-blur-sm">
          <CardHeader className="space-y-3 text-center pb-2">
            <div className="mx-auto w-16 h-16 bg-gradient-to-br from-green-400 to-emerald-500 rounded-2xl flex items-center justify-center shadow-lg">
              <Mail className="w-8 h-8 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
              Check Your Email
            </CardTitle>
            <CardDescription className="text-gray-600">
              We've sent a magic link to <span className="font-medium text-gray-800">{email}</span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-2">
            <p className="text-sm text-gray-500 text-center">
              Click the link in the email to sign in. The link will expire in 1 hour.
            </p>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setMagicLinkSent(false)
                setShowMagicLink(false)
              }}
            >
              Back to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div ref={contentRef} className="w-fit h-fit flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl p-1">
      <Card className="w-[380px] shadow-xl border-0 bg-white/80 backdrop-blur-sm">
        <CardHeader className="space-y-3 text-center pb-2">
          <div className="mx-auto w-16 h-16 bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg transform hover:scale-105 transition-transform">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">
            Welcome Back
          </CardTitle>
          <CardDescription className="text-gray-600">
            Sign in to continue to Nexus-V
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pt-2">
          {/* OAuth Buttons */}
          <div className="grid grid-cols-3 gap-3">
            <Button
              variant="outline"
              className="h-11 hover:bg-gray-50 hover:border-gray-300 transition-all"
              onClick={() => handleOAuthLogin('google')}
              disabled={isLoading}
            >
              <Chrome className="w-5 h-5 text-red-500" />
            </Button>
            <Button
              variant="outline"
              className="h-11 hover:bg-gray-50 hover:border-gray-300 transition-all"
              onClick={() => handleOAuthLogin('github')}
              disabled={isLoading}
            >
              <Github className="w-5 h-5" />
            </Button>
            <Button
              variant="outline"
              className="h-11 hover:bg-gray-50 hover:border-gray-300 transition-all"
              onClick={() => handleOAuthLogin('apple')}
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
              <span className="bg-white px-2 text-gray-500">or continue with email</span>
            </div>
          </div>

          {/* Email/Password Form */}
          <form onSubmit={showMagicLink ? handleMagicLink : handleEmailLogin} className="space-y-3">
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

            {!showMagicLink && (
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
            )}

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
                  {showMagicLink ? 'Send Magic Link' : 'Sign In'}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </form>

          {/* Toggle Magic Link */}
          <button
            type="button"
            onClick={() => setShowMagicLink(!showMagicLink)}
            className="w-full text-sm text-gray-500 hover:text-violet-600 transition-colors"
          >
            {showMagicLink ? 'Sign in with password instead' : 'Sign in with magic link'}
          </button>

          {/* Forgot Password */}
          {!showMagicLink && (
            <button
              type="button"
              onClick={onForgotPassword}
              className="w-full text-sm text-gray-500 hover:text-violet-600 transition-colors"
            >
              Forgot your password?
            </button>
          )}
        </CardContent>

        <CardFooter className="flex flex-col items-center pt-2 pb-6">
          <p className="text-sm text-gray-600">
            Don't have an account?{' '}
            <button
              type="button"
              onClick={onSwitchToSignup}
              className="font-medium text-violet-600 hover:text-violet-700 transition-colors"
            >
              Sign up
            </button>
          </p>
        </CardFooter>
      </Card>
    </div>
  )
}

export default LoginPage
