import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { motion } from 'framer-motion';
import { CreditCard, Coins, Check, Loader2, Package } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { toast } from 'sonner';

export default function BuyTokens() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [packages, setPackages] = useState([]);
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [customAmount, setCustomAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);

  useEffect(() => {
    fetchPackages();
    
    // Check if returning from Stripe
    const sessionId = searchParams.get('session_id');
    const paymentStatus = searchParams.get('payment');
    if (sessionId && paymentStatus === 'success') {
      pollPaymentStatus(sessionId);
    }
  }, [searchParams]);

  const fetchPackages = async () => {
    try {
      const res = await api.getTokenPackages();
      setPackages(res.data.packages);
    } catch (err) {
      console.error('Failed to fetch packages:', err);
    }
  };

  const pollPaymentStatus = async (sessionId, attempts = 0) => {
    const maxAttempts = 10;
    const pollInterval = 2000;

    if (attempts >= maxAttempts) {
      toast.error('Payment verification timed out. Please check your dashboard.');
      setCheckingPayment(false);
      return;
    }

    setCheckingPayment(true);
    try {
      const res = await api.getPaymentStatus(sessionId);
      if (res.data.payment_status === 'paid') {
        toast.success(`Payment successful! ${res.data.amount} USDT credited to your wallet.`);
        setCheckingPayment(false);
        navigate('/dashboard');
        return;
      } else if (res.data.status === 'expired') {
        toast.error('Payment session expired. Please try again.');
        setCheckingPayment(false);
        return;
      }
      // Continue polling
      setTimeout(() => pollPaymentStatus(sessionId, attempts + 1), pollInterval);
    } catch (err) {
      console.error('Payment status check failed:', err);
      setTimeout(() => pollPaymentStatus(sessionId, attempts + 1), pollInterval);
    }
  };

  const handleBuy = async (packageId, amount = null) => {
    setLoading(true);
    try {
      const originUrl = window.location.origin;
      const res = await api.buyTokens(packageId, originUrl, amount);
      // Redirect to Stripe
      window.location.href = res.data.checkout_url;
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create checkout');
      setLoading(false);
    }
  };

  if (checkingPayment) {
    return (
      <div className="min-h-screen bg-[#050505] pt-20 flex items-center justify-center" data-testid="payment-checking">
        <div className="text-center">
          <Loader2 size={48} className="mx-auto mb-4 animate-spin text-[#7000FF]" />
          <h2 className="font-mono font-bold text-2xl mb-2">VERIFYING PAYMENT</h2>
          <p className="text-[#A1A1AA]">Please wait while we confirm your purchase...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] pt-20 pb-12" data-testid="buy-tokens-page">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="w-16 h-16 bg-[#7000FF]/10 flex items-center justify-center mx-auto mb-4">
            <CreditCard size={32} className="text-[#7000FF]" />
          </div>
          <h1 className="font-mono font-bold text-3xl sm:text-4xl mb-2">BUY TOKENS</h1>
          <p className="text-[#A1A1AA]">Purchase USDT to start trading on Fity</p>
        </motion.div>

        {/* Packages Grid */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          {packages.map((pkg, i) => (
            <motion.div
              key={pkg.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              onClick={() => setSelectedPackage(pkg.id)}
              className={`bg-[#0A0A0A] border p-6 cursor-pointer transition-all ${
                selectedPackage === pkg.id
                  ? 'border-[#7000FF] glow-brand'
                  : 'border-[#27272A] hover:border-[#3F3F46]'
              }`}
              data-testid={`package-${pkg.id}`}
            >
              <div className="flex items-center justify-between mb-4">
                <Package size={24} className="text-[#7000FF]" />
                {selectedPackage === pkg.id && (
                  <Check size={20} className="text-success" />
                )}
              </div>
              <h3 className="font-mono font-bold text-xl mb-2">{pkg.name}</h3>
              <div className="flex items-baseline gap-2 mb-4">
                <span className="font-mono font-black text-3xl">${pkg.price}</span>
                <span className="text-[#52525B]">USD</span>
              </div>
              <div className="flex items-center gap-2 text-success">
                <Coins size={18} />
                <span className="font-mono font-bold">{pkg.usdt.toLocaleString()} USDT</span>
              </div>
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  handleBuy(pkg.id);
                }}
                disabled={loading}
                className="w-full mt-6 font-mono uppercase"
                data-testid={`buy-${pkg.id}`}
              >
                {loading ? 'Processing...' : 'Buy Now'}
              </Button>
            </motion.div>
          ))}
        </div>

        {/* Custom Amount */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass p-6"
          data-testid="custom-amount-section"
        >
          <h3 className="font-mono font-bold text-xl mb-4">CUSTOM AMOUNT</h3>
          <p className="text-[#A1A1AA] mb-4">Enter any amount (minimum $10)</p>
          
          <div className="flex gap-4">
            <div className="flex-1">
              <Label className="font-mono text-sm uppercase mb-2">Amount (USD)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#52525B] font-mono">$</span>
                <Input
                  type="number"
                  min="10"
                  step="10"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  placeholder="100"
                  className="pl-8 h-12 font-mono text-lg"
                  data-testid="custom-amount-input"
                />
              </div>
            </div>
            <div className="flex-1">
              <Label className="font-mono text-sm uppercase mb-2">You Receive</Label>
              <div className="h-12 bg-[#0A0A0A] border border-[#27272A] flex items-center px-4">
                <Coins size={18} className="text-success mr-2" />
                <span className="font-mono font-bold text-success">
                  {customAmount ? parseFloat(customAmount).toLocaleString() : '0'} USDT
                </span>
              </div>
            </div>
          </div>
          
          <Button
            onClick={() => handleBuy('custom', parseFloat(customAmount))}
            disabled={loading || !customAmount || parseFloat(customAmount) < 10}
            className="w-full mt-6 h-14 font-mono uppercase tracking-wider text-lg gap-2"
            data-testid="buy-custom"
          >
            {loading ? (
              <><Loader2 className="animate-spin" size={20} /> Processing...</>
            ) : (
              <><CreditCard size={20} /> Pay ${customAmount || '0'} with Card</>
            )}
          </Button>
        </motion.div>

        {/* Info */}
        <p className="text-center text-[#52525B] text-sm mt-8">
          Secure payments powered by Stripe. Tokens are credited instantly after payment.
        </p>
      </div>
    </div>
  );
}
