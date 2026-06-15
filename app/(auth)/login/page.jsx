// app/(auth)/login/page.jsx
'use client';

import { useState, useEffect } from 'react';
import { signIn, useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, AnimatePresence } from 'framer-motion';
import { z } from 'zod';
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  LogIn,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export default function LoginForm() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [serverError, setServerError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    if (status === 'authenticated') {
      router.push('/dashboard');
    }
  }, [status, router]);

  const onSubmit = async (data) => {
    setIsLoading(true);
    setServerError(null);

    const res = await signIn('credentials', {
      email: data.email,
      password: data.password,
      redirect: false,
    });

    if (res?.error) {
      setServerError('Invalid email or password');
      setIsLoading(false);
      return;
    }

    router.push('/dashboard');
  };

  if (status === 'loading') {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{
          background: 'linear-gradient(135deg, #370324, #80073E, #BF2146)',
        }}
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
          className="w-20 h-20 rounded-full border-4 border-transparent"
          style={{ borderTopColor: '#FDB53F', borderRightColor: '#F76B2F' }}
        />
      </div>
    );
  }

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.15, delayChildren: 0.2 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.6, ease: 'easeOut' },
    },
  };

  return (
    <div
      className="relative min-h-screen overflow-hidden flex items-center justify-center p-4"
      style={{
        background:
          'linear-gradient(90deg, #FDB53F, #F76B2F, #BF2146, #80073E)',
      }}
    >
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          className="absolute w-96 h-96 rounded-full opacity-20"
          style={{
            background:
              'radial-gradient(circle, rgba(253,181,63,0.4) 0%, transparent 70%)',
            top: '10%',
            left: '-5%',
          }}
          animate={{ x: [0, 50, 0], y: [0, -30, 0], scale: [1, 1.1, 1] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute w-80 h-80 rounded-full opacity-20"
          style={{
            background:
              'radial-gradient(circle, rgba(247,107,47,0.4) 0%, transparent 70%)',
            bottom: '5%',
            right: '-5%',
          }}
          animate={{ x: [0, -40, 0], y: [0, 40, 0], scale: [1, 1.15, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute w-64 h-64 rounded-full opacity-10"
          style={{
            background:
              'radial-gradient(circle, rgba(128,7,62,0.4) 0%, transparent 70%)',
            top: '50%',
            left: '50%',
          }}
          animate={{ scale: [1, 1.2, 1], opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div
          className="absolute inset-0 opacity-5"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3Cpattern id='grid' width='60' height='60' patternUnits='userSpaceOnUse'%3E%3Cpath d='M 60 0 L 0 0 0 60' fill='none' stroke='white' stroke-width='1'/%3E%3C/pattern%3E%3C/defs%3E%3Crect width='100%25' height='100%25' fill='url(%23grid)'/%3E%3C/svg%3E")`,
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={containerVariants}
        >
          <motion.div variants={itemVariants} className="text-center mb-10">
            <motion.div
              className="inline-flex items-center justify-center mb-6"
              whileHover={{ scale: 1.05 }}
            >
              <div className="relative">
                <div
                  className="w-24 h-24 rounded-2xl flex items-center justify-center shadow-2xl backdrop-blur-sm"
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(253,181,63,0.2), rgba(191,33,70,0.2))',
                    border: '2px solid rgba(253,181,63,0.3)',
                  }}
                >
                  <img
                    src="/sruja.png"
                    alt="Logo"
                    className="w-24 h-24 object-contain"
                  />
                </div>
                <motion.div
                  className="absolute -top-2 -right-2 w-8 h-8 rounded-full flex items-center justify-center"
                  style={{ background: '#BF2146' }}
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  <ShieldCheck className="w-4 h-4 text-white" />
                </motion.div>
              </div>
            </motion.div>
            <h1
              className="text-5xl font-bold mb-3 tracking-tight"
              style={{ color: '#FDB53F' }}
            >
              Welcome Back
            </h1>
            <p className="text-lg text-white/80">
              Sign in to continue your journey
            </p>
          </motion.div>

          <motion.div variants={itemVariants} className="relative group">
            <div
              className="absolute -inset-1 rounded-3xl opacity-40 group-hover:opacity-70 blur-lg transition-all duration-500"
              style={{
                background:
                  'linear-gradient(135deg, #FDB53F, #F76B2F, #BF2146)',
              }}
            />

            <div
              className="relative rounded-3xl p-8 backdrop-blur-xl shadow-2xl"
              style={{
                background: 'rgba(55, 3, 36, 0.6)',
                border: '1px solid rgba(253,181,63,0.2)',
              }}
            >
              <AnimatePresence mode="wait">
                {serverError && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mb-6 overflow-hidden"
                  >
                    <div
                      className="p-4 rounded-xl flex items-start gap-3"
                      style={{
                        background: 'rgba(191,33,70,0.2)',
                        border: '1px solid rgba(191,33,70,0.4)',
                      }}
                    >
                      <div
                        className="w-1 h-full rounded-full mt-1"
                        style={{ background: '#BF2146', minHeight: '20px' }}
                      />
                      <div>
                        <p className="text-white font-medium">Login Failed</p>
                        <p className="text-sm text-white/70">{serverError}</p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-white/80 mb-2">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 transition-colors"
                      style={{ color: errors.email ? '#BF2146' : '#FDB53F' }}
                    />
                    <input
                      {...register('email')}
                      type="email"
                      placeholder="Enter your email"
                      className="w-full pl-12 pr-4 py-3.5 rounded-xl text-white placeholder-white/40 transition-all duration-300 focus:outline-none"
                      style={{
                        background: 'rgba(255,255,255,0.05)',
                        border: errors.email
                          ? '2px solid #BF2146'
                          : '1px solid rgba(253,181,63,0.3)',
                      }}
                    />
                  </div>
                  <AnimatePresence>
                    {errors.email && (
                      <motion.p
                        initial={{ opacity: 0, y: -5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="text-sm mt-1.5 ml-1"
                        style={{ color: '#F76B2F' }}
                      >
                        {errors.email.message}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>

                <div>
                  <label className="block text-sm font-medium text-white/80 mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 transition-colors"
                      style={{ color: errors.password ? '#BF2146' : '#FDB53F' }}
                    />
                    <input
                      {...register('password')}
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      className="w-full pl-12 pr-12 py-3.5 rounded-xl text-white placeholder-white/40 transition-all duration-300 focus:outline-none"
                      style={{
                        background: 'rgba(255,255,255,0.05)',
                        border: errors.password
                          ? '2px solid #BF2146'
                          : '1px solid rgba(253,181,63,0.3)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 transform -translate-y-1/2 transition-colors"
                      style={{ color: '#FDB53F' }}
                    >
                      {showPassword ? (
                        <EyeOff className="w-5 h-5" />
                      ) : (
                        <Eye className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                  <AnimatePresence>
                    {errors.password && (
                      <motion.p
                        initial={{ opacity: 0, y: -5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="text-sm mt-1.5 ml-1"
                        style={{ color: '#F76B2F' }}
                      >
                        {errors.password.message}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>

                <motion.button
                  type="submit"
                  disabled={isLoading}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="relative w-full py-4 rounded-xl text-white font-semibold text-lg overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
                  style={{
                    background: isLoading
                      ? 'linear-gradient(90deg, #80073E, #BF2146)'
                      : 'linear-gradient(90deg, #FDB53F, #F76B2F, #BF2146)',
                    boxShadow: '0 10px 40px rgba(191,33,70,0.3)',
                  }}
                >
                  <span className="relative z-10 flex items-center justify-center gap-3">
                    {isLoading ? (
                      <>
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{
                            duration: 1,
                            repeat: Infinity,
                            ease: 'linear',
                          }}
                          className="w-5 h-5 rounded-full border-2 border-white border-t-transparent"
                        />
                        Authenticating...
                      </>
                    ) : (
                      <>
                        <LogIn className="w-5 h-5" />
                        Sign In
                        <motion.span
                          animate={{ x: [0, 5, 0] }}
                          transition={{ duration: 1.5, repeat: Infinity }}
                        >
                          <ArrowRight className="w-5 h-5" />
                        </motion.span>
                      </>
                    )}
                  </span>
                </motion.button>
              </form>
            </div>
          </motion.div>

          <motion.div variants={itemVariants} className="text-center mt-8">
            <p className="text-xs text-white/50">
              By signing in, you agree to our{' '}
              <a
                href="/terms"
                className="hover:underline"
                style={{ color: '#FDB53F' }}
              >
                Terms of Service
              </a>{' '}
              and{' '}
              <a
                href="/privacy"
                className="hover:underline"
                style={{ color: '#FDB53F' }}
              >
                Privacy Policy
              </a>
            </p>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
