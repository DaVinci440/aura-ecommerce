import { useEffect, useMemo, useState } from 'react';
import type { CatalogProduct } from '../../../packages/contracts/src/index';

export function StorefrontApp() {
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/store/products')
      .then(async response => {
        if (!response.ok) throw new Error('The collection is unavailable right now.');
        const data = await response.json();
        setProducts(Array.isArray(data.products) ? data.products : []);
      })
      .catch(reason => setError(reason instanceof Error ? reason.message : 'Could not load products.'))
      .finally(() => setLoading(false));
  }, []);

  const visibleProducts = useMemo(() => products.filter(product =>
    `${product.name} ${product.category} ${product.tags.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase())
  ), [products, query]);

  return <div className="storefront">
    <header className="store-header"><a href="/" className="wordmark">OHEMAABA <small>MODEST &amp; STYLISH</small></a><a href="/shop/" className="shop-link">Customer collection</a></header>
    <main>
      <section className="hero"><p>THOUGHTFULLY MADE · BEAUTIFULLY WORN</p><h1>Elegance in<br /><em>every detail.</em></h1><a href="#collection">Explore the collection</a></section>
      <section id="collection" className="collection"><div className="collection-heading"><div><p>THE OHEMAABA EDIT</p><h2>Pieces to live in.</h2></div><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search the collection" aria-label="Search products" /></div>
        {loading && <p className="state">Loading the collection…</p>}
        {error && <p className="state error">{error}</p>}
        {!loading && !error && visibleProducts.length === 0 && <p className="state">No pieces match your search.</p>}
        <div className="product-grid">{visibleProducts.map(product => <article className="product-card" key={product.id}>
          <div className="product-image">{product.imageUrl && <img src={product.imageUrl} alt={product.name} loading="lazy" />}</div>
          <div className="product-copy"><p>{product.category}</p><h3>{product.name}</h3><strong>GH₵{product.price.toFixed(2)}</strong><small>{product.stock > 0 ? `${product.stock} available` : 'Sold out'}</small></div>
        </article>)}</div>
      </section>
    </main>
    <footer>Modest &amp; Stylish by Ohemaaba · Made with care in Ghana</footer>
  </div>;
}
