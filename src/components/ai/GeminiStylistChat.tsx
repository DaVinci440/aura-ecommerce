import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, 
  Send, 
  Bot, 
  User, 
  Globe, 
  ExternalLink, 
  RefreshCw, 
  Trash2, 
  X, 
  Maximize2, 
  Minimize2, 
  ChevronDown, 
  ChevronUp, 
  Shirt, 
  Layers, 
  Compass, 
  ShoppingBag, 
  Check, 
  Copy,
  Search,
  Zap,
  Cpu,
  Info
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AIChatModel, AIRolePersona, Product } from '../../types';
import { BrandEmblem } from '../common/BrandLogo';
import { formatPrice } from '../../utils/currency';

export const GeminiStylistChat: React.FC = () => {
  const {
    isChatOpen,
    setIsChatOpen,
    chatMessages,
    chatLoading,
    chatModel,
    setChatModel,
    useSearchGrounding,
    setUseSearchGrounding,
    chatPersona,
    setChatPersona,
    sendChatMessage,
    clearChat,
    products,
    setSelectedProductId,
    addToCart,
    showNotification
  } = useStore();

  const [inputVal, setInputVal] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on message updates
  useEffect(() => {
    if (isChatOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, chatLoading, isChatOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal.trim() || chatLoading) return;
    const msg = inputVal;
    setInputVal('');
    sendChatMessage(msg);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showNotification('Styling response copied to clipboard', 'success');
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Find matching catalog products mentioned in AI text
  const getReferencedProducts = (text: string): Product[] => {
    const lower = text.toLowerCase();
    return products.filter(p => lower.includes(p.name.toLowerCase())).slice(0, 2);
  };

  // Suggested prompt questions
  const quickPrompts = [
    { label: "👗 Church Sunday Outfit (GH₵ 400)", prompt: "Suggest a modest, elegant outfit for a Sunday church service in Accra under GH₵ 400." },
    { label: "🌍 2026 Modest Trends in Ghana", prompt: "Use Google Search to tell me about the top 2026 modest fashion and hijab/wrap trends in West Africa." },
    { label: "🧺 Satin & Cashmere Garment Care", prompt: "How should I wash, steam, and protect delicate fabrics like Satin and Cashmere from wear?" },
    { label: "💼 Modest Workwear in Warm Weather", prompt: "What are the best breathable, modest office wear combinations for a warm tropical climate?" },
  ];

  // Helper to render Markdown-like text simply
  const renderFormattedContent = (content: string) => {
    const lines = content.split('\n');
    return (
      <div className="space-y-1.5 text-xs sm:text-sm leading-relaxed text-slate-800">
        {lines.map((line, idx) => {
          if (!line.trim()) return <div key={idx} className="h-1.5" />;

          // Heading 3 or 2
          if (line.startsWith('### ') || line.startsWith('## ')) {
            const clean = line.replace(/^#{2,3}\s*/, '');
            return (
              <h4 key={idx} className="font-serif font-bold text-slate-950 text-sm mt-2 mb-1 text-indigo-950">
                {clean}
              </h4>
            );
          }

          // Bullet list item
          if (line.startsWith('- ') || line.startsWith('* ')) {
            const clean = line.substring(2);
            return (
              <div key={idx} className="flex items-start space-x-2 pl-1 my-0.5">
                <span className="text-indigo-600 font-bold leading-none mt-1.5">•</span>
                <span className="flex-1" dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(clean) }} />
              </div>
            );
          }

          // Numbered list item
          const numMatch = line.match(/^(\d+)\.\s+(.*)/);
          if (numMatch) {
            return (
              <div key={idx} className="flex items-start space-x-2 pl-1 my-0.5">
                <span className="text-indigo-600 font-bold font-mono text-xs mt-0.5">{numMatch[1]}.</span>
                <span className="flex-1" dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(numMatch[2]) }} />
              </div>
            );
          }

          return (
            <p key={idx} dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(line) }} />
          );
        })}
      </div>
    );
  };

  const formatInlineMarkdown = (str: string) => {
    const escaped = str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    return escaped
      .replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-slate-900">$1</strong>')
      .replace(/\*(.*?)\*/g, '<em class="italic">$1</em>')
      .replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 bg-slate-100 text-indigo-700 rounded font-mono text-[11px]">$1</code>');
  };

  return (
    <>
      {/* Floating Stylist Launcher Pill (Fixed Bottom Right) */}
      {!isChatOpen && (
        <button
          id="open-gemini-stylist-chat"
          onClick={() => setIsChatOpen(true)}
          className="fixed bottom-6 right-6 z-40 bg-slate-900 hover:bg-slate-950 text-white rounded-full p-1 pl-4 pr-4 sm:pr-5 shadow-2xl border border-indigo-500/40 flex items-center space-x-2.5 transition-all transform hover:scale-105 active:scale-95 group"
          title="Open Ohemaaba AI Personal Stylist & Trend Assistant"
        >
          <div className="relative">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-indigo-400 flex items-center justify-center text-white shadow-inner">
              <Sparkles className="w-4 h-4 text-indigo-100 group-hover:rotate-12 transition-transform" />
            </div>
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400 border-2 border-slate-900 rounded-full animate-pulse" />
          </div>

          <div className="text-left hidden xs:block">
            <div className="flex items-center space-x-1.5">
              <span className="text-xs font-bold font-serif tracking-wide text-white">Ohemaaba AI</span>
              <span className="text-[9px] bg-indigo-500/30 text-indigo-300 px-1.5 py-0.2 rounded font-mono">
                Google Search
              </span>
            </div>
            <span className="text-[10px] text-slate-400 block -mt-0.5">Modest Stylist &amp; 2026 Trends</span>
          </div>
        </button>
      )}

      {/* Slide-in / Modal Chat Interface */}
      {isChatOpen && (
        <div className={`fixed z-50 transition-all duration-300 ease-out ${
          isExpanded
            ? 'inset-2 sm:inset-6 max-w-5xl mx-auto'
            : 'bottom-4 right-4 w-[95vw] sm:w-[460px] h-[640px] max-h-[90vh]'
        }`}>
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 flex flex-col h-full overflow-hidden ring-1 ring-slate-900/10">
            {/* Chat Top Header */}
            <div className="bg-slate-900 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between border-b border-slate-800 shrink-0">
              <div className="flex items-center space-x-3">
                <div className="relative">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-900 flex items-center justify-center border border-indigo-400/40 shadow-sm">
                    <BrandEmblem className="w-5 h-5 text-indigo-200" color="#818CF8" />
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400 border-2 border-slate-900 rounded-full" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="font-serif font-bold text-sm text-white">
                      Ohemaaba Stylist AI
                    </h3>
                    <span className="text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-1.5 py-0.2 rounded font-mono">
                      {chatModel.replace('gemini-', '')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 flex items-center space-x-1">
                    <span>Modest &amp; Stylish by Ohemaaba</span>
                    <span>&bull;</span>
                    <span className="text-emerald-400">Online</span>
                  </p>
                </div>
              </div>

              {/* Action Buttons: Expand, Config, Clear, Close */}
              <div className="flex items-center space-x-1 text-slate-400">
                <button
                  onClick={() => setShowConfig(!showConfig)}
                  className={`p-1.5 rounded-lg transition ${
                    showConfig ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800 hover:text-white'
                  }`}
                  title="Configure AI Model & Persona"
                >
                  <Cpu className="w-4 h-4" />
                </button>

                <button
                  onClick={clearChat}
                  className="p-1.5 hover:bg-slate-800 hover:text-rose-300 rounded-lg transition"
                  title="Clear Chat History"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                <button
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="p-1.5 hover:bg-slate-800 hover:text-white rounded-lg transition hidden sm:block"
                  title={isExpanded ? "Collapse View" : "Expand View"}
                >
                  {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>

                <button
                  onClick={() => setIsChatOpen(false)}
                  className="p-1.5 hover:bg-slate-800 hover:text-white rounded-lg transition"
                  title="Close Chat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Model & Persona Configuration Drawer (Collapsible) */}
            {showConfig && (
              <div className="bg-slate-950 text-slate-200 p-4 border-b border-slate-800 text-xs space-y-3 animate-in slide-in-from-top-2 duration-200">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-indigo-400 uppercase tracking-wider text-[10px]">
                    Stylist Configuration &amp; Grounding
                  </span>
                  <button onClick={() => setShowConfig(false)} className="text-slate-400 hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Model Selector */}
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1 font-medium">Gemini Model:</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'gemini-3.7-flash', name: '3.7 Flash', desc: 'Standard + Search' },
                      { id: 'gemini-3.1-flash-lite', name: '3.1 Flash Lite', desc: 'Ultra Fast' },
                      { id: 'gemini-3.1-pro-preview', name: '3.1 Pro', desc: 'Deep Reasoning' },
                    ].map(m => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setChatModel(m.id as AIChatModel)}
                        className={`p-2 rounded-lg text-left border transition ${
                          chatModel === m.id
                            ? 'bg-indigo-600/30 border-indigo-500 text-white shadow-xs'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <div className="font-bold text-[11px]">{m.name}</div>
                        <div className="text-[9px] text-slate-400">{m.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Search Grounding Toggle */}
                <div className="flex items-center justify-between p-2.5 bg-slate-900 rounded-xl border border-slate-800">
                  <div className="flex items-center space-x-2">
                    <Globe className="w-4 h-4 text-sky-400" />
                    <div>
                      <span className="font-semibold text-slate-200 block text-[11px]">Google Search Grounding</span>
                      <span className="text-[10px] text-slate-400">Live 2026 fashion trends, local events &amp; fabric care data</span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={useSearchGrounding}
                    onChange={(e) => setUseSearchGrounding(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500 accent-indigo-600"
                  />
                </div>

                {/* Persona Mode */}
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1 font-medium">Styling Persona:</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'stylist', label: 'Modest Stylist', icon: Shirt },
                      { id: 'care', label: 'Fabric Care', icon: Layers },
                      { id: 'trends', label: '2026 Trends', icon: Compass },
                    ].map(p => {
                      const Icon = p.icon;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setChatPersona(p.id as AIRolePersona)}
                          className={`p-2 rounded-lg flex items-center space-x-1.5 border transition ${
                            chatPersona === p.id
                              ? 'bg-indigo-600 text-white border-indigo-500 font-semibold'
                              : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="text-[10px] truncate">{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Conversation Messages Scrollable Thread */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/70">
              {chatMessages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex items-start space-x-2.5 ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {/* Assistant Avatar */}
                  {msg.role === 'model' && (
                    <div className="w-7 h-7 rounded-lg bg-slate-900 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5 border border-indigo-500/30">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                  )}

                  {/* Message Bubble Card */}
                  <div className={`max-w-[85%] sm:max-w-[80%] rounded-2xl p-3.5 sm:p-4 text-xs sm:text-sm shadow-xs ${
                    msg.role === 'user'
                      ? 'bg-slate-900 text-white rounded-tr-xs'
                      : 'bg-white text-slate-800 border border-slate-200/80 rounded-tl-xs'
                  }`}>
                    {/* Header info in bubble */}
                    <div className="flex items-center justify-between mb-1.5 gap-3">
                      <span className={`text-[10px] font-semibold ${msg.role === 'user' ? 'text-indigo-300' : 'text-indigo-900 font-serif'}`}>
                        {msg.role === 'user' ? 'You' : 'Ohemaaba AI'}
                      </span>
                      <div className="flex items-center space-x-1.5 text-[10px] text-slate-400">
                        {msg.searchUsed && (
                          <span className="inline-flex items-center space-x-1 bg-sky-50 text-sky-700 px-1.5 py-0.2 rounded font-medium border border-sky-200">
                            <Globe className="w-2.5 h-2.5" />
                            <span>Grounded</span>
                          </span>
                        )}
                        <span>{msg.timestamp}</span>
                        {msg.role === 'model' && (
                          <button
                            onClick={() => handleCopy(msg.id, msg.content)}
                            className="text-slate-400 hover:text-slate-700 p-0.5"
                            title="Copy text"
                          >
                            {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Content */}
                    {msg.role === 'user' ? (
                      <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      renderFormattedContent(msg.content)
                    )}

                    {/* Grounding Citations Links */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1.5">
                        <div className="flex items-center space-x-1 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                          <Globe className="w-3 h-3 text-sky-600" />
                          <span>Google Search Sources:</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sources.filter(src => { try { return new URL(src.uri).protocol === 'https:'; } catch { return false; } }).map((src, i) => (
                            <a
                              key={i}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center space-x-1 bg-slate-50 hover:bg-slate-100 text-slate-700 px-2 py-1 rounded-md text-[10px] font-medium border border-slate-200 transition truncate max-w-[200px]"
                              title={src.title}
                            >
                              <span className="truncate">{src.title || src.uri}</span>
                              <ExternalLink className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Matching Boutique Products Quick Action */}
                    {msg.role === 'model' && (
                      (() => {
                        const matched = getReferencedProducts(msg.content);
                        if (matched.length === 0) return null;
                        return (
                          <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-2">
                            <span className="text-[10px] font-bold text-indigo-900 uppercase tracking-wider block">
                              Featured in Storefront:
                            </span>
                            <div className="space-y-1.5">
                              {matched.map(prod => (
                                <div
                                  key={prod.id}
                                  className="p-2 bg-indigo-50/50 rounded-xl border border-indigo-100 flex items-center justify-between gap-2"
                                >
                                  <div className="flex items-center space-x-2 truncate">
                                    <img
                                      src={prod.imageUrl}
                                      alt={prod.name}
                                      className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0"
                                    />
                                    <div className="truncate">
                                      <span className="font-semibold text-slate-900 block text-xs truncate">
                                        {prod.name}
                                      </span>
                                      <span className="text-[10px] font-mono text-indigo-700 font-bold">
                                        {formatPrice(prod.price)}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center space-x-1 shrink-0">
                                    <button
                                      onClick={() => setSelectedProductId(prod.id)}
                                      className="px-2 py-1 bg-white hover:bg-slate-100 text-slate-800 rounded-lg text-[10px] font-medium border border-slate-200 shadow-2xs transition"
                                    >
                                      Details
                                    </button>
                                    <button
                                      onClick={() => addToCart(prod, prod.sizes[0] || 'M', prod.colors[0] || 'Champagne')}
                                      className="px-2 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-semibold flex items-center space-x-1 shadow-2xs transition"
                                    >
                                      <ShoppingBag className="w-2.5 h-2.5" />
                                      <span>Add</span>
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()
                    )}
                  </div>

                  {/* User Avatar */}
                  {msg.role === 'user' && (
                    <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              ))}

              {/* Chat Loading Typing Indicator */}
              {chatLoading && (
                <div className="flex items-start space-x-2.5">
                  <div className="w-7 h-7 rounded-lg bg-slate-900 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5 border border-indigo-500/30">
                    <Sparkles className="w-3.5 h-3.5 animate-spin" />
                  </div>
                  <div className="bg-white rounded-2xl rounded-tl-xs p-3.5 border border-slate-200 shadow-xs flex items-center space-x-2">
                    <div className="flex space-x-1">
                      <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                      <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                      <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce"></div>
                    </div>
                    <span className="text-[11px] text-slate-500 font-medium">
                      {useSearchGrounding ? "Searching Google & curating styling..." : "Styling outfit..."}
                    </span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick Suggested Prompt Pills */}
            <div className="bg-white border-t border-slate-100 p-2.5 overflow-x-auto shrink-0 flex items-center space-x-1.5 scrollbar-none">
              {quickPrompts.map((qp, i) => (
                <button
                  key={i}
                  onClick={() => sendChatMessage(qp.prompt)}
                  disabled={chatLoading}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-900 text-slate-700 rounded-full text-[11px] font-medium whitespace-nowrap transition border border-slate-200/80 disabled:opacity-50"
                >
                  {qp.label}
                </button>
              ))}
            </div>

            {/* Bottom Message Input Form */}
            <form onSubmit={handleSubmit} className="p-3 bg-white border-t border-slate-200 shrink-0">
              <div className="relative flex items-center">
                <input
                  id="gemini-chat-input"
                  type="text"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  placeholder="Ask about modest styling, 2026 trends, or garment care..."
                  disabled={chatLoading}
                  className="w-full pl-3.5 pr-11 py-2.5 bg-slate-50 rounded-xl text-xs sm:text-sm text-slate-900 border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white transition"
                />

                <button
                  type="submit"
                  disabled={!inputVal.trim() || chatLoading}
                  className="absolute right-1.5 p-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white rounded-lg shadow-xs transition"
                  title="Send Message"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1.5 px-1">
                <span className="flex items-center space-x-1">
                  <Sparkles className="w-2.5 h-2.5 text-indigo-500" />
                  <span>Powered by Gemini &amp; Google Search Grounding</span>
                </span>
                <span className="font-mono text-slate-500">GH₵ Ghana Cedis</span>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
