import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { motion } from 'framer-motion';
import { Wallet, Link2, Unlink, CheckCircle, AlertCircle, ExternalLink } from 'lucide-react';
import { Button } from '../components/ui/button';
import { toast } from 'sonner';

export default function ConnectWallet() {
  const [connectedWallets, setConnectedWallets] = useState([]);
  const [connecting, setConnecting] = useState(null);
  const [loading, setLoading] = useState(true);

  const walletOptions = [
    {
      id: 'metamask',
      name: 'MetaMask',
      chain: 'ethereum',
      icon: 'https://upload.wikimedia.org/wikipedia/commons/3/36/MetaMask_Fox.svg',
      description: 'Connect your Ethereum wallet'
    },
    {
      id: 'phantom',
      name: 'Phantom',
      chain: 'solana',
      icon: 'https://phantom.app/img/phantom-logo.svg',
      description: 'Connect your Solana wallet'
    },
    {
      id: 'solflare',
      name: 'Solflare',
      chain: 'solana',
      icon: 'https://solflare.com/favicon.ico',
      description: 'Connect your Solana wallet'
    }
  ];

  useEffect(() => {
    fetchConnectedWallets();
  }, []);

  const fetchConnectedWallets = async () => {
    try {
      const res = await api.getExternalWallets();
      setConnectedWallets(res.data);
    } catch (err) {
      console.error('Failed to fetch wallets:', err);
    } finally {
      setLoading(false);
    }
  };

  const connectMetaMask = async () => {
    if (typeof window.ethereum === 'undefined') {
      toast.error('MetaMask not installed. Please install MetaMask extension.');
      window.open('https://metamask.io/download/', '_blank');
      return;
    }

    setConnecting('metamask');
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      const address = accounts[0];
      
      await api.connectExternalWallet(address, 'metamask', 'ethereum');
      toast.success('MetaMask connected successfully!');
      fetchConnectedWallets();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to connect MetaMask');
    } finally {
      setConnecting(null);
    }
  };

  const connectPhantom = async () => {
    if (typeof window.solana === 'undefined' || !window.solana.isPhantom) {
      toast.error('Phantom not installed. Please install Phantom wallet.');
      window.open('https://phantom.app/', '_blank');
      return;
    }

    setConnecting('phantom');
    try {
      const response = await window.solana.connect();
      const address = response.publicKey.toString();
      
      await api.connectExternalWallet(address, 'phantom', 'solana');
      toast.success('Phantom connected successfully!');
      fetchConnectedWallets();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to connect Phantom');
    } finally {
      setConnecting(null);
    }
  };

  const connectSolflare = async () => {
    if (typeof window.solflare === 'undefined') {
      toast.error('Solflare not installed. Please install Solflare wallet.');
      window.open('https://solflare.com/', '_blank');
      return;
    }

    setConnecting('solflare');
    try {
      await window.solflare.connect();
      const address = window.solflare.publicKey.toString();
      
      await api.connectExternalWallet(address, 'solflare', 'solana');
      toast.success('Solflare connected successfully!');
      fetchConnectedWallets();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to connect Solflare');
    } finally {
      setConnecting(null);
    }
  };

  const handleConnect = (walletId) => {
    switch (walletId) {
      case 'metamask':
        connectMetaMask();
        break;
      case 'phantom':
        connectPhantom();
        break;
      case 'solflare':
        connectSolflare();
        break;
      default:
        toast.error('Wallet not supported');
    }
  };

  const handleDisconnect = async (chain) => {
    try {
      await api.disconnectExternalWallet(chain);
      toast.success('Wallet disconnected');
      fetchConnectedWallets();
    } catch (err) {
      toast.error('Failed to disconnect wallet');
    }
  };

  const isConnected = (chain) => {
    return connectedWallets.some(w => w.chain === chain);
  };

  const getConnectedAddress = (chain) => {
    const wallet = connectedWallets.find(w => w.chain === chain);
    return wallet?.wallet_address || '';
  };

  const formatAddress = (addr) => {
    if (!addr) return '';
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  return (
    <div className="min-h-screen bg-[#050505] pt-20 pb-12" data-testid="connect-wallet-page">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="w-16 h-16 bg-[#7000FF]/10 flex items-center justify-center mx-auto mb-4">
            <Wallet size={32} className="text-[#7000FF]" />
          </div>
          <h1 className="font-mono font-bold text-3xl sm:text-4xl mb-2">CONNECT WALLET</h1>
          <p className="text-[#A1A1AA]">Link your external wallets to your Fity account</p>
        </motion.div>

        {/* Connected Wallets Summary */}
        {connectedWallets.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass p-4 mb-8"
          >
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle size={18} className="text-success" />
              <span className="font-mono text-sm uppercase text-success">{connectedWallets.length} Wallet(s) Connected</span>
            </div>
            <div className="space-y-2">
              {connectedWallets.map((w) => (
                <div key={w.chain} className="flex items-center justify-between text-sm">
                  <span className="text-[#A1A1AA]">{w.chain.charAt(0).toUpperCase() + w.chain.slice(1)}</span>
                  <code className="font-mono text-[#52525B]">{formatAddress(w.wallet_address)}</code>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Wallet Options */}
        <div className="space-y-4">
          {walletOptions.map((wallet, i) => {
            const connected = isConnected(wallet.chain);
            const address = getConnectedAddress(wallet.chain);
            
            return (
              <motion.div
                key={wallet.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className={`bg-[#0A0A0A] border p-6 transition-colors ${
                  connected ? 'border-success/50' : 'border-[#27272A] hover:border-[#3F3F46]'
                }`}
                data-testid={`wallet-${wallet.id}`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#121212] rounded-full flex items-center justify-center p-2">
                    <img src={wallet.icon} alt={wallet.name} className="w-8 h-8" />
                  </div>
                  
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-mono font-bold text-lg">{wallet.name}</h3>
                      <span className="text-xs px-2 py-0.5 bg-[#121212] text-[#52525B] font-mono uppercase">
                        {wallet.chain}
                      </span>
                    </div>
                    {connected ? (
                      <code className="text-sm text-success font-mono">{formatAddress(address)}</code>
                    ) : (
                      <p className="text-[#52525B] text-sm">{wallet.description}</p>
                    )}
                  </div>
                  
                  {connected ? (
                    <Button
                      variant="outline"
                      onClick={() => handleDisconnect(wallet.chain)}
                      className="gap-2 border-error/50 text-error hover:bg-error/10"
                      data-testid={`disconnect-${wallet.id}`}
                    >
                      <Unlink size={16} />
                      Disconnect
                    </Button>
                  ) : (
                    <Button
                      onClick={() => handleConnect(wallet.id)}
                      disabled={connecting === wallet.id}
                      className="gap-2"
                      data-testid={`connect-${wallet.id}`}
                    >
                      {connecting === wallet.id ? (
                        'Connecting...'
                      ) : (
                        <>
                          <Link2 size={16} />
                          Connect
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mt-8 p-4 bg-[#0A0A0A] border border-[#27272A]"
        >
          <div className="flex gap-3">
            <AlertCircle size={20} className="text-[#F59E0B] flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-[#A1A1AA] text-sm">
                Connecting your wallet allows you to receive tokens directly to your external address. 
                Your private keys always remain in your wallet - Fity never has access to them.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
