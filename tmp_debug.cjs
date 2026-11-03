const fs = require('node:fs');
const path = require('node:path');
const root = 'C:/Users/obeng/Documents/GitHub/aura-ecommerce';
const files = ['src/context/StoreContext.tsx'];
for (const rel of files) {
  const p = path.join(root, rel);
  let text = fs.readFileSync(p, 'utf8');
  console.log('before', text.includes('Authorization: `Bearer ${token}`'));
  text = text.replace(/Authorization:\s*`[^`]*`/g, 'Authorization: `Bearer ${token}`');
  console.log('after', text.includes('Authorization: `Bearer ${token}`'));
}
