import React from 'react';
import { createRoot } from 'react-dom/client';
import { StorefrontApp } from './storefront-app';
import './style.css';

createRoot(document.getElementById('root')!).render(<React.StrictMode><StorefrontApp /></React.StrictMode>);
