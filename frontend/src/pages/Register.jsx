import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { ArrowLeft, Mail, Lock, User } from 'lucide-react';

export default function Register() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      await register(email, password, username);
      toast.success('Account created! You received 10,000 USDT to start trading.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex" data-testid="register-page">
      {/* Left Panel - Visual */}
      <div className="hidden lg:flex flex-1 relative items-center justify-center bg-[#0A0A0A] border-r border-[#27272A]">
        <div className="absolute inset-0 hero-gradient" />
        <div className="relative text-center p-12">
          <div className="w-32 h-32 bg-white flex items-center justify-center mx-auto mb-8">
            <span className="font-mono font-black text-black text-6xl">F</span>
          </div>
          <h2 className="font-mono font-bold text-2xl mb-4">START WITH 10K USDT</h2>
          <p className="text-[#A1A1AA] max-w-sm">Create your account and get 10,000 USDT instantly to practice trading</p>
        </div>
      </div>

      {/* Right Panel - Form */}
      <div className="flex-1 flex flex-col justify-center px-8 sm:px-16 lg:px-24">
        <Link to="/" className="inline-flex items-center gap-2 text-[#A1A1AA] hover:text-white mb-12 transition-colors">
          <ArrowLeft size={18} />
          <span className="font-mono text-sm">Back to Home</span>
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md"
        >
          <div className="mb-8">
            <h1 className="font-mono font-bold text-3xl sm:text-4xl mb-2">CREATE ACCOUNT</h1>
            <p className="text-[#A1A1AA]">Join the future of crypto trading</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="username" className="font-mono text-sm uppercase tracking-wider">Username</Label>
              <div className="relative">
                <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#52525B]" />
                <Input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="cryptotrader"
                  className="pl-10 h-12 font-mono"
                  required
                  data-testid="register-username"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="font-mono text-sm uppercase tracking-wider">Email</Label>
              <div className="relative">
                <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#52525B]" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="trader@fity.com"
                  className="pl-10 h-12 font-mono"
                  required
                  data-testid="register-email"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="font-mono text-sm uppercase tracking-wider">Password</Label>
              <div className="relative">
                <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#52525B]" />
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="pl-10 h-12 font-mono"
                  required
                  data-testid="register-password"
                />
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-12 font-mono uppercase tracking-wider"
              disabled={loading}
              data-testid="register-submit"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

          <p className="mt-8 text-center text-[#A1A1AA]">
            Already have an account?{' '}
            <Link to="/login" className="text-white hover:text-[#7000FF] transition-colors font-mono" data-testid="go-login">
              Sign in
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
