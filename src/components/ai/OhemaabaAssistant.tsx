import React, { useMemo, useState } from 'react';
import { Bot, Minus, Send, Sparkles, ShoppingBag, Trash2, X, Plus, PackageSearch } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

const QUICK_ACTIONS = [
  'Recommend an outfit for a wedding',
  'Help me choose a modest office outfit',
  'What is trending right now?',
  'Help me find something under GH₵500',
  'Track my latest order'
];

export const OhemaabaAssistant: React.FC = () => {
  const {
    isChatOpen, setIsChatOpen, chatMessages, chatLoading, sendChatMessage,
    clearChat, products, currentUser, orders, addToCart, showNotification
  } = useStore();
  const [input, setInput] = useState('');
  const [minimized, setMinimized] = useState(false);

  const productCount = products.length;
  const recommendedProducts = useMemo(
    () => products.filter(product => product.stock > 0).sort((a, b) => b.rating - a.rating).slice(0, 3),
    [products]
  );
  const myOpenOrders = useMemo(
    () => currentUser ? orders.filter(order => order.userId === currentUser.id && !['delivered', 'cancelled'].includes(order.status)).length : 0,
    [currentUser, orders]
  );

  const submit = async (text = input) => {
    const value = text.trim();
    if (!value || chatLoading) return;
    setInput('');
    await sendChatMessage(value);
  };

  return (
    <>
      {!isChatOpen && (
        <button
          onClick={() => { setIsChatOpen(true); setMinimized(false); }}
          className="fixed bottom-6 right-6 z-40 rounded-full bg-slate-900 text-white px-4 py-3 shadow-2xl flex items-center gap-2 hover:bg-slate-800"
        >
          <span className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center"><Bot className="w-4 h-4" /></span>
          <span className="text-xs font-semibold">Ohemaaba Assistant</span>
          <Sparkles className="w-4 h-4 text-indigo-300" />
        </button>
      )}

      {isChatOpen && (
        <div className={`fixed right-4 bottom-4 z-50 w-[calc(100vw-2rem)] sm:w-[430px] ${minimized ? 'h-auto' : 'h-[min(700px,calc(100vh-2rem))]'}`}>
          <section className="h-full bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            <header className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center"><Bot className="w-5 h-5" /></div>
                <div>
                  <h3 className="text-sm font-semibold">Ohemaaba Assistant</h3>
                  <p className="text-[10px] text-slate-400">{productCount} products · {myOpenOrders} open orders</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => setMinimized(v => !v)} className="p-1.5 hover:bg-white/10 rounded" title="Minimize"><Minus className="w-4 h-4" /></button>
                <button onClick={() => { setIsChatOpen(false); setMinimized(false); }} className="p-1.5 hover:bg-white/10 rounded" title="Close"><X className="w-4 h-4" /></button>
              </div>
            </header>

            {!minimized && (
              <>
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
                  {chatMessages.length === 0 && (
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-2"><Sparkles className="w-4 h-4 text-indigo-600" /><p className="text-sm font-semibold">Your shopping assistant</p></div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        I can recommend products, compare styles, answer store questions, explain care instructions, check your order context, and search current fashion trends when needed.
                      </p>
                      <div className="grid grid-cols-1 gap-2 mt-4">
                        {QUICK_ACTIONS.map(action => (
                          <button key={action} onClick={() => void submit(action)} className="text-left text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50 text-slate-700">
                            {action}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {chatMessages.map(message => (
                    <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                        message.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
                      }`}>
                        {message.content}
                        {message.sources?.length ? (
                          <div className="mt-2 pt-2 border-t border-slate-200 text-[10px] text-slate-500">
                            {message.sources.slice(0, 3).map(source => <div key={source.uri}>Source: {source.title}</div>)}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ))}

                  {chatLoading && (
                    <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 text-xs text-slate-500 w-fit">Thinking...</div>
                  )}

                  {chatMessages.length === 0 && recommendedProducts.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-xl p-3">
                      <div className="flex items-center gap-2 mb-3"><PackageSearch className="w-4 h-4 text-indigo-600" /><p className="text-xs font-semibold">Available picks</p></div>
                      <div className="space-y-2">
                        {recommendedProducts.map(product => (
                          <div key={product.id} className="flex items-center gap-3 border border-slate-100 rounded-lg p-2">
                            <img src={product.imageUrl} alt={product.name} className="w-10 h-12 object-cover rounded-md" />
                            <div className="min-w-0 flex-1"><p className="text-[11px] font-semibold truncate">{product.name}</p><p className="text-[10px] text-slate-500">GH₵{product.price.toFixed(2)} · {product.stock} in stock</p></div>
                            <button onClick={() => { addToCart(product, product.sizes[0], product.colors[0]); showNotification(`${product.name} added to your cart.`, 'success'); }} className="p-2 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100" title="Add to cart"><Plus className="w-4 h-4" /></button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-3 border-t border-slate-200 bg-white">
                  <div className="flex gap-2">
                    <input
                      value={input}
                      onChange={event => setInput(event.target.value)}
                      onKeyDown={event => { if (event.key === 'Enter') void submit(); }}
                      placeholder="Ask about products, orders, styling..."
                      className="flex-1 border border-slate-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                    <button onClick={() => void submit()} disabled={!input.trim() || chatLoading} className="px-3 rounded-xl bg-indigo-600 text-white disabled:opacity-40">
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <p className="text-[10px] text-slate-400 flex items-center gap-1"><ShoppingBag className="w-3 h-3" /> Product-aware assistant</p>
                    <button onClick={clearChat} className="text-[10px] text-slate-500 hover:text-rose-600 flex items-center gap-1"><Trash2 className="w-3 h-3" /> Clear</button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
};
