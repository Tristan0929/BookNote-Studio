#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = process.cwd();

function loadEnvLocal() {
	const envPath = resolve(root, '.env.local');
	if (!existsSync(envPath)) return {};
	const out = {};
	const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);
	for (const line of lines) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#')) continue;
		const idx = trimmed.indexOf('=');
		if (idx === -1) continue;
		const key = trimmed.slice(0, idx).trim();
		const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
		out[key] = val;
	}
	return out;
}

const envLocal = loadEnvLocal();
const vaultPath = process.argv[2] || process.env.OBSIDIAN_VAULT || envLocal.OBSIDIAN_VAULT;

if (!vaultPath) {
	console.error('❌ Please provide your Obsidian vault path via:');
	console.error('   1) Create .env.local with: OBSIDIAN_VAULT="/path/to/your/Obsidian Vault"');
	console.error('   2) Or pass directly: npm run sync -- "/path/to/your/Obsidian Vault"');
	process.exit(1);
}

const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.json'), 'utf8'));
const targetDir = join(vaultPath, '.obsidian', 'plugins', manifest.id);

console.log('🔨 Building plugin...');
execSync('npm run build', { stdio: 'inherit', cwd: root });

mkdirSync(targetDir, { recursive: true });
for (const file of ['main.js', 'manifest.json', 'styles.css']) {
	copyFileSync(resolve(root, file), join(targetDir, file));
}

console.log(`✅ Synced v${manifest.version} to: ${targetDir}`);
console.log('💡 Reload Obsidian (Cmd+R) or toggle the plugin off/on to test changes immediately.');
