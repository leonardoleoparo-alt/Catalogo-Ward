/**
 * Catalog Schema & Integrity Validator
 * Runs static verification checks on data/categories.json and data/items.json.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, '..');

const categoriesPath = path.join(baseDir, 'data', 'categories.json');
const itemsPath = path.join(baseDir, 'data', 'items.json');

console.log('=== INICIANDO VALIDAÇÃO DE INTEGRIDADE DO CATÁLOGO ===\n');

let errors = [];
let warnings = [];

// 1. Check if files exist and parse JSON
if (!fs.existsSync(categoriesPath)) {
  errors.push(`Arquivo não encontrado: ${categoriesPath}`);
}
if (!fs.existsSync(itemsPath)) {
  errors.push(`Arquivo não encontrado: ${itemsPath}`);
}

if (errors.length > 0) {
  console.error('Erros críticos:', errors);
  process.exit(1);
}

const categories = JSON.parse(fs.readFileSync(categoriesPath, 'utf8'));
const items = JSON.parse(fs.readFileSync(itemsPath, 'utf8'));

console.log(`✓ Carregadas ${categories.length} categorias.`);
console.log(`✓ Carregados ${items.length} itens.`);

// 2. Validate Categories
const categoryIds = new Set();
categories.forEach((cat, idx) => {
  if (!cat.id) errors.push(`Categoria no índice ${idx} não possui ID.`);
  if (!cat.name) errors.push(`Categoria ${cat.id} não possui nome.`);
  if (categoryIds.has(cat.id)) errors.push(`ID de categoria duplicado: ${cat.id}`);
  categoryIds.add(cat.id);
});

// 3. Validate Items
const itemIds = new Set();
items.forEach((item, idx) => {
  // Required fields
  if (!item.id) errors.push(`Item no índice ${idx} não possui ID.`);
  if (!item.name) errors.push(`Item ${item.id || idx} não possui nome.`);
  if (itemIds.has(item.id)) errors.push(`ID de item duplicado: ${item.id}`);
  itemIds.add(item.id);

  // Category reference check
  if (!categoryIds.has(item.category)) {
    errors.push(`Item "${item.id}" faz referência a uma categoria inexistente: "${item.category}"`);
  }

  // Price validation
  if (typeof item.buyPrice !== 'number' || item.buyPrice < 0) {
    warnings.push(`Item "${item.id}" tem buyPrice inválido ou negativo: ${item.buyPrice}`);
  }
  if (typeof item.sellPrice !== 'number' || item.sellPrice < 0) {
    warnings.push(`Item "${item.id}" tem sellPrice inválido ou negativo: ${item.sellPrice}`);
  }
});

// 4. Validate Recipe References (Referential Integrity)
let craftableCount = 0;
items.forEach(item => {
  if (item.recipe) {
    craftableCount++;
    const recipe = item.recipe;

    if (!Array.isArray(recipe.materials) || recipe.materials.length === 0) {
      errors.push(`Item craftável "${item.id}" possui campo recipe sem array de materiais.`);
    } else {
      recipe.materials.forEach(mat => {
        if (!mat.itemId) {
          errors.push(`Receita de "${item.id}" possui material sem itemId.`);
        } else if (!itemIds.has(mat.itemId)) {
          errors.push(`Receita de "${item.id}" referencia material inexistente no catálogo: "${mat.itemId}"`);
        }

        if (typeof mat.quantity !== 'number' || mat.quantity <= 0) {
          errors.push(`Receita de "${item.id}" possui quantidade inválida para o material "${mat.itemId}": ${mat.quantity}`);
        }
      });
    }

    if (recipe.outputQuantity && (typeof recipe.outputQuantity !== 'number' || recipe.outputQuantity <= 0)) {
      errors.push(`Receita de "${item.id}" possui outputQuantity inválido: ${recipe.outputQuantity}`);
    }
  }
});

console.log(`✓ Verificadas ${craftableCount} receitas de crafting.`);

// Output Report
console.log('\n--- RESULTADOS DO TESTE ---');
if (warnings.length > 0) {
  console.log(`\n⚠️  Avisos (${warnings.length}):`);
  warnings.forEach(w => console.log(`  - ${w}`));
}

if (errors.length > 0) {
  console.error(`\n❌ ERROS ENCONTRADOS (${errors.length}):`);
  errors.forEach(e => console.error(`  - ${e}`));
  process.exit(1);
} else {
  console.log('\n✅ SUCESSO TOTAL! 100% dos dados, categorias, itens e receitas são válidos e íntegros!');
}
