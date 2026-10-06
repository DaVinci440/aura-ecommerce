import React from 'react';
import { createRoot } from 'react-dom/client';
import { Storefront } from './storefront';
import './style.css';

createRoot(document.getElementById('root')!).render(<React.StrictMode><Storefront /></React.StrictMode>);
