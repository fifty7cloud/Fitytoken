import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Wallet, TrendingUp, ArrowLeftRight, PlusCircle, History, LogOut, User, Menu, CreditCard, Link2, Send } from 'lucide-react';
import { useState } from 'react';

export function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { path: '/dashboard', label: 'Dashboard', icon: Wallet },
    { path: '/market', label: 'Market', icon: TrendingUp },
    { path: '/swap', label: 'Swap', icon: ArrowLeftRight },
    { path: '/buy', label: 'Buy', icon: CreditCard },
  ];

  const moreLinks = [
    { path: '/create', label: 'Create Coin', icon: PlusCircle },
    { path: '/transfer', label: 'Send', icon: Send },
    { path: '/connect-wallet', label: 'Connect Wallet', icon: Link2 },
    { path: '/transactions', label: 'History', icon: History },
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-[#27272A]" data-testid="navbar">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2" data-testid="nav-logo">
            <div className="w-8 h-8 bg-white flex items-center justify-center">
              <span className="font-mono font-black text-black text-lg">F</span>
            </div>
            <span className="font-mono font-bold text-xl tracking-tight">FITY</span>
          </Link>

          {/* Desktop Nav */}
          {user && (
            <div className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const isActive = location.pathname === link.path;
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    data-testid={`nav-${link.path.slice(1)}`}
                    className={`flex items-center gap-2 px-4 py-2 font-mono text-sm uppercase tracking-wider transition-colors ${
                      isActive 
                        ? 'text-white bg-[#121212]' 
                        : 'text-[#A1A1AA] hover:text-white hover:bg-[#0A0A0A]'
                    }`}
                  >
                    <Icon size={16} />
                    {link.label}
                  </Link>
                );
              })}
            </div>
          )}

          {/* User Menu */}
          <div className="flex items-center gap-2">
            {user ? (
              <>
                {/* More dropdown for secondary links */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="hidden md:flex gap-2 font-mono text-sm" data-testid="more-menu-btn">
                      <Menu size={16} />
                      More
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    {moreLinks.map((link) => {
                      const Icon = link.icon;
                      return (
                        <DropdownMenuItem key={link.path} onClick={() => navigate(link.path)} data-testid={`more-${link.path.slice(1)}`}>
                          <Icon size={16} className="mr-2" />
                          {link.label}
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* User menu */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="gap-2" data-testid="user-menu-btn">
                      <User size={16} />
                      <span className="hidden sm:inline font-mono">{user.username}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={() => navigate('/connect-wallet')} data-testid="menu-connect-wallet">
                      <Link2 size={16} className="mr-2" />
                      Connect Wallet
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout} data-testid="logout-btn">
                      <LogOut size={16} className="mr-2" />
                      Logout
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login">
                  <Button variant="ghost" data-testid="login-nav-btn">Login</Button>
                </Link>
                <Link to="/register">
                  <Button data-testid="register-nav-btn">Get Started</Button>
                </Link>
              </div>
            )}}

            {/* Mobile Menu Toggle */}
            {user && (
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={() => setMobileOpen(!mobileOpen)}
                data-testid="mobile-menu-btn"
              >
                <Menu size={20} />
              </Button>
            )}
          </div>
        </div>

        {/* Mobile Nav */}
        {user && mobileOpen && (
          <div className="md:hidden pb-4 space-y-1" data-testid="mobile-nav">
            {[...navLinks, ...moreLinks].map((link) => {
              const Icon = link.icon;
              const isActive = location.pathname === link.path;
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 font-mono text-sm uppercase ${
                    isActive ? 'text-white bg-[#121212]' : 'text-[#A1A1AA]'
                  }`}
                >
                  <Icon size={18} />
                  {link.label}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </nav>
  );
}
