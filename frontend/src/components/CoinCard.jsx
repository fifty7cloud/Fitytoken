import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown } from 'lucide-react';

export function CoinCard({ coin, onClick }) {
  const isPositive = coin.price_change_percentage_24h >= 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      onClick={onClick}
      className="coin-card bg-[#0A0A0A] border border-[#27272A] p-4 cursor-pointer"
      data-testid={`coin-card-${coin.id}`}
    >
      <div className="flex items-center gap-3 mb-4">
        {coin.image && (
          <img src={coin.image} alt={coin.name} className="w-10 h-10 rounded-full" />
        )}
        <div className="flex-1 min-w-0">
          <h3 className="font-mono font-bold text-white truncate">{coin.name}</h3>
          <p className="text-[#52525B] font-mono text-sm">{coin.symbol}</p>
        </div>
        <div className={`flex items-center gap-1 px-2 py-1 text-sm font-mono ${isPositive ? 'text-success bg-success/10' : 'text-error bg-error/10'}`}>
          {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
          {Math.abs(coin.price_change_percentage_24h || 0).toFixed(2)}%
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between items-baseline">
          <span className="text-[#A1A1AA] text-sm">Price</span>
          <span className="font-mono font-bold text-lg">
            ${(coin.current_price || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
        <div className="flex justify-between items-baseline">
          <span className="text-[#52525B] text-xs">Market Cap</span>
          <span className="font-mono text-[#A1A1AA] text-sm">
            ${((coin.market_cap || 0) / 1e9).toFixed(2)}B
          </span>
        </div>
        <div className="flex justify-between items-baseline">
          <span className="text-[#52525B] text-xs">24h Volume</span>
          <span className="font-mono text-[#A1A1AA] text-sm">
            ${((coin.volume_24h || 0) / 1e9).toFixed(2)}B
          </span>
        </div>
      </div>
    </motion.div>
  );
}
