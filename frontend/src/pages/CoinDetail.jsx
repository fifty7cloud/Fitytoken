import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import { 
  Rocket, TrendingUp, Users, Clock, CheckCircle, 
  Lock, AlertCircle, ArrowLeft, Coins, Sparkles 
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Progress } from '../components/ui/progress';
import { toast } from 'sonner';

export default function CoinDetail() {
  const { coinId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [coin, setCoin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [buyAmount, setBuyAmount] = useState('');
  const [buying, setBuying] = useState(false);
  const [wallet, setWallet] = useState(null);

  useEffect(() => {
    fetchCoin();
    if (user) fetchWallet();
  }, [coinId, user]);

  const fetchCoin = async () => {
    try {
      const res = await api.getCustomCoin(coinId);
      setCoin(res.data);
    } catch (err) {
      toast.error('Coin not found');
      navigate('/market');
    } finally {
      setLoading(false);
    }
  };

  const fetchWallet = async () => {
    try {
      const res = await api.getWallet();
      setWallet(res.data);
    } catch (err) {
      console.error('Failed to fetch wallet:', err);
    }
  };

  const getUsdtBalance = () => {
    if (!wallet) return 0;
    const usdt = wallet.balances?.find(b => b.coin_id === 'tether');
    return usdt?.amount || 0;
  };

  const handleBuy = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    const amount = parseFloat(buyAmount);
    if (!amount || amount <= 0) {
      toast.error('Enter a valid amount');
      return;
    }

    if (amount > getUsdtBalance()) {
      toast.error('Insufficient USDT balance');
      return;
    }

    setBuying(true);
    try {
      const res = await api.buyCustomCoin(coinId, amount);
      if (res.data.is_graduated) {
        toast.success(`🎉 Token Graduated! ${res.data.tokens_received.toFixed(2)} ${coin.symbol} added to wallet!`);
      } else if (res.data.is_presale) {
        toast.success(`${res.data.tokens_received.toFixed(2)} ${coin.symbol} reserved! Tokens unlock at 100% graduation.`);
      } else {
        toast.success(`${res.data.tokens_received.toFixed(2)} ${coin.symbol} added to wallet!`);
      }
      setBuyAmount('');
      fetchCoin();
      fetchWallet();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Purchase failed');
    } finally {
      setBuying(false);
    }
  };

  const isCreator = user && coin?.creator_id === user.id;
  const canBuy = !coin?.graduation_enabled || coin?.is_graduated || coin?.creator_has_bought || isCreator;
  const tokensToReceive = buyAmount ? (parseFloat(buyAmount) / (coin?.current_price || 0.01)) : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] pt-20 px-4" data-testid="coin-detail-loading">
        <div className="max-w-2xl mx-auto animate-pulse space-y-6">
          <div className="h-8 bg-[#0A0A0A] w-32" />
          <div className="h-64 bg-[#0A0A0A]" />
          <div className="h-48 bg-[#0A0A0A]" />
        </div>
      </div>
    );
  }

  if (!coin) return null;

  return (
    <div className="min-h-screen bg-[#050505] pt-20 pb-12" data-testid="coin-detail-page">
      <div className="max-w-2xl mx-auto px-4 sm:px-6">
        {/* Back Button */}
        <button 
          onClick={() => navigate(-1)} 
          className="flex items-center gap-2 text-[#A1A1AA] hover:text-white mb-6 transition-colors"
        >
          <ArrowLeft size={18} />
          <span className="font-mono text-sm">Back</span>
        </button>

        {/* Coin Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass p-6 mb-6"
        >
          <div className="flex items-center gap-4 mb-4">
            <div className="w-16 h-16 rounded-full bg-[#7000FF]/20 flex items-center justify-center">
              {coin.icon_url ? (
                <img src={coin.icon_url} alt={coin.name} className="w-12 h-12 rounded-full" />
              ) : (
                <span className="font-mono font-bold text-2xl text-[#7000FF]">{coin.symbol.slice(0, 2)}</span>
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h1 className="font-mono font-bold text-2xl">{coin.name}</h1>
                {coin.is_graduated && coin.graduation_enabled && (
                  <span className="px-2 py-0.5 bg-success/10 text-success text-xs font-mono uppercase flex items-center gap-1">
                    <CheckCircle size={12} /> Graduated
                  </span>
                )}
                {coin.is_presale && !coin.is_graduated && (
                  <span className="px-2 py-0.5 bg-[#7000FF]/10 text-[#7000FF] text-xs font-mono uppercase flex items-center gap-1">
                    <Rocket size={12} /> Presale
                  </span>
                )}
              </div>
              <p className="text-[#52525B] font-mono">{coin.symbol}</p>
            </div>
            <div className="text-right">
              <p className="font-mono font-bold text-2xl">${coin.current_price.toFixed(4)}</p>
              <p className="text-[#52525B] text-sm">per token</p>
            </div>
          </div>

          {coin.description && (
            <p className="text-[#A1A1AA] mb-4">{coin.description}</p>
          )}

          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="bg-[#0A0A0A] p-3">
              <p className="text-[#52525B] text-xs uppercase mb-1">Supply</p>
              <p className="font-mono font-bold">{coin.total_supply.toLocaleString()}</p>
            </div>
            <div className="bg-[#0A0A0A] p-3">
              <p className="text-[#52525B] text-xs uppercase mb-1">Market Cap</p>
              <p className="font-mono font-bold">${(coin.total_supply * coin.current_price).toLocaleString()}</p>
            </div>
            <div className="bg-[#0A0A0A] p-3">
              <p className="text-[#52525B] text-xs uppercase mb-1">Buyers</p>
              <p className="font-mono font-bold">{coin.presale_buyers || 0}</p>
            </div>
          </div>
        </motion.div>

        {/* Graduation Progress Card */}
        {coin.graduation_enabled && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className={`p-6 mb-6 border ${coin.is_graduated ? 'bg-success/5 border-success/30' : 'bg-[#0A0A0A] border-[#27272A]'}`}
            data-testid="graduation-card"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Rocket size={20} className={coin.is_graduated ? 'text-success' : 'text-[#7000FF]'} />
                <h2 className="font-mono font-bold text-lg">CRYPTO GRADUATION</h2>
              </div>
              <span className={`font-mono font-bold text-2xl ${coin.is_graduated ? 'text-success' : 'text-[#7000FF]'}`}>
                {Math.round(coin.graduation_percentage || 0)}%
              </span>
            </div>

            {/* Progress Bar */}
            <div className="relative mb-4">
              <div className="h-4 bg-[#121212] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${coin.graduation_percentage || 0}%` }}
                  transition={{ duration: 1, ease: 'easeOut' }}
                  className={`h-full ${coin.is_graduated ? 'bg-success' : 'bg-gradient-to-r from-[#7000FF] to-[#9333EA]'}`}
                  data-testid="graduation-progress-bar"
                />
              </div>
              {/* Milestone markers */}
              <div className="flex justify-between mt-2 text-xs text-[#52525B] font-mono">
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span className={coin.is_graduated ? 'text-success' : ''}>100%</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="flex items-center gap-2">
                <TrendingUp size={16} className="text-[#52525B]" />
                <span className="text-[#A1A1AA]">Progress:</span>
                <span className="font-mono">${(coin.graduation_progress || 0).toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-2">
                <Coins size={16} className="text-[#52525B]" />
                <span className="text-[#A1A1AA]">Target:</span>
                <span className="font-mono">${(coin.graduation_target || 0).toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-2">
                <Users size={16} className="text-[#52525B]" />
                <span className="text-[#A1A1AA]">Presale Buyers:</span>
                <span className="font-mono">{coin.presale_buyers || 0}</span>
              </div>
              <div className="flex items-center gap-2">
                {coin.creator_has_bought ? (
                  <>
                    <CheckCircle size={16} className="text-success" />
                    <span className="text-success">Creator Activated</span>
                  </>
                ) : (
                  <>
                    <Clock size={16} className="text-[#F59E0B]" />
                    <span className="text-[#F59E0B]">Awaiting Creator</span>
                  </>
                )}
              </div>
            </div>

            {coin.is_graduated ? (
              <div className="mt-4 p-3 bg-success/10 border border-success/30 flex items-center gap-2">
                <Sparkles size={18} className="text-success" />
                <p className="text-success font-mono text-sm">
                  🎉 This token has graduated! All presale tokens have been distributed.
                </p>
              </div>
            ) : !coin.creator_has_bought ? (
              <div className="mt-4 p-3 bg-[#F59E0B]/10 border border-[#F59E0B]/30 flex items-center gap-2">
                <Lock size={18} className="text-[#F59E0B]" />
                <p className="text-[#F59E0B] font-mono text-sm">
                  {isCreator 
                    ? 'Make your first purchase to activate presale for other buyers!' 
                    : 'Waiting for creator to make the first purchase to enable presale.'}
                </p>
              </div>
            ) : (
              <div className="mt-4 p-3 bg-[#7000FF]/10 border border-[#7000FF]/30 flex items-center gap-2">
                <AlertCircle size={18} className="text-[#7000FF]" />
                <p className="text-[#A1A1AA] font-mono text-sm">
                  Presale active! Tokens will be distributed to your wallet when graduation reaches 100%.
                </p>
              </div>
            )}
          </motion.div>
        )}

        {/* Buy Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass p-6"
          data-testid="buy-section"
        >
          <h2 className="font-mono font-bold text-lg mb-4">
            {coin.is_presale && !coin.is_graduated ? 'JOIN PRESALE' : 'BUY TOKENS'}
          </h2>

          {user ? (
            <>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between mb-2">
                    <Label className="font-mono text-sm uppercase">Amount (USDT)</Label>
                    <span className="text-[#52525B] text-sm">
                      Balance: {getUsdtBalance().toFixed(2)} USDT
                    </span>
                  </div>
                  <div className="swap-input p-4 rounded">
                    <div className="flex gap-4">
                      <Input
                        type="number"
                        value={buyAmount}
                        onChange={(e) => setBuyAmount(e.target.value)}
                        placeholder="100"
                        className="flex-1 text-right font-mono text-xl bg-transparent border-0"
                        disabled={!canBuy}
                        data-testid="buy-amount-input"
                      />
                      <button
                        onClick={() => setBuyAmount(getUsdtBalance().toString())}
                        className="text-[#7000FF] font-mono text-sm hover:underline"
                        disabled={!canBuy}
                      >
                        MAX
                      </button>
                    </div>
                  </div>
                </div>

                {buyAmount && parseFloat(buyAmount) > 0 && (
                  <div className="bg-[#0A0A0A] p-4 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-[#52525B]">You receive</span>
                      <span className="font-mono font-bold text-success">
                        {tokensToReceive.toFixed(4)} {coin.symbol}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-[#52525B]">Price per token</span>
                      <span className="font-mono">${coin.current_price.toFixed(4)}</span>
                    </div>
                    {coin.is_presale && !coin.is_graduated && (
                      <div className="flex justify-between text-sm">
                        <span className="text-[#52525B]">Graduation contribution</span>
                        <span className="font-mono text-[#7000FF]">+{parseFloat(buyAmount).toFixed(2)} USD</span>
                      </div>
                    )}
                  </div>
                )}

                <Button
                  onClick={handleBuy}
                  disabled={buying || !canBuy || !buyAmount}
                  className="w-full h-14 font-mono uppercase tracking-wider text-lg gap-2"
                  data-testid="buy-btn"
                >
                  {buying ? (
                    'Processing...'
                  ) : !canBuy ? (
                    <><Lock size={20} /> Waiting for Creator</>
                  ) : coin.is_presale && !coin.is_graduated ? (
                    <><Rocket size={20} /> Join Presale</>
                  ) : (
                    <><Coins size={20} /> Buy {coin.symbol}</>
                  )}
                </Button>
              </div>
            </>
          ) : (
            <div className="text-center py-8">
              <p className="text-[#A1A1AA] mb-4">Connect to buy tokens</p>
              <Button onClick={() => navigate('/login')} className="font-mono uppercase">
                Login to Buy
              </Button>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
