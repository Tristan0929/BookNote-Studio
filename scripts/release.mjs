#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const targetArg = args.find((a) => !a.startsWith('--'));

function readJson(file) {
	return JSON.parse(readFileSync(resolve(root, file), 'utf8'));
}

function writeJson(file, data, indent = '\t') {
	writeFileSync(resolve(root, file), JSON.stringify(data, null, indent) + '\n', 'utf8');
}

function bumpSemver(current, bumpType) {
	const match = current.match(/^(\d+)\.(\d+)\.(\d+)$/);
	if (!match) throw new Error(`Invalid current version in manifest.json: ${current}`);
	let [, maj, min, pat] = match.map(Number);
	if (bumpType === 'major') return `${maj + 1}.0.0`;
	if (bumpType === 'minor') return `${maj}.${min + 1}.0`;
	if (bumpType === 'patch') return `${maj}.${min}.${pat + 1}`;
	throw new Error(`Unknown bump type: ${bumpType}`);
}

function run(cmd, options = {}) {
	console.log(`\n$ ${cmd}`);
	if (dryRun && options.mutating) {
		console.log('  (dry-run: skipped)');
		return '';
	}
	return execSync(cmd, { stdio: 'inherit', cwd: root });
}

const manifest = readJson('manifest.json');
const pkg = readJson('package.json');
const versions = readJson('versions.json');

let targetVersion = manifest.version;
if (targetArg) {
	if (['patch', 'minor', 'major'].includes(targetArg)) {
		targetVersion = bumpSemver(manifest.version, targetArg);
	} else if (/^\d+\.\d+\.\d+$/.test(targetArg)) {
		targetVersion = targetArg;
	} else {
		console.error('❌ Invalid version argument. Use x.y.z (no "v" prefix) or patch|minor|major.');
		process.exit(1);
	}
}

console.log(`🚀 Preparing Kindle Transformation release: ${targetVersion}${dryRun ? ' (DRY RUN)' : ''}`);

// 1. Sync version across manifest.json, package.json, versions.json
manifest.version = targetVersion;
pkg.version = targetVersion;
versions[targetVersion] = manifest.minAppVersion;

if (!dryRun) {
	writeJson('manifest.json', manifest, '\t');
	writeJson('package.json', pkg, 2);
	writeJson('versions.json', versions, '\t');
	console.log(`✅ Synced manifest.json, package.json, and versions.json to ${targetVersion}`);
} else {
	console.log(`  (dry-run) Would sync manifest.json, package.json, versions.json to ${targetVersion}`);
}

// 2. Build main.js
run('npm run build');

// 3. Check git repo & commit/tag/push
try {
	execSync('git rev-parse --is-inside-work-tree', { stdio: 'ignore', cwd: root });
} catch {
	console.error('\n❌ This folder is not a git repository yet.');
	console.error('Run the one-time git setup first, then re-run: npm run release');
	process.exit(1);
}

// Check if tag already exists locally
let tagExists = false;
try {
	execSync(`git rev-parse -q --verify "refs/tags/${targetVersion}"`, { stdio: 'ignore', cwd: root });
	tagExists = true;
} catch {
	tagExists = false;
}

if (tagExists) {
	console.error(`\n❌ Git tag "${targetVersion}" already exists! Choose a newer version, e.g.: npm run release -- patch`);
	process.exit(1);
}

run('git add -A', { mutating: true });
try {
	if (!dryRun) {
		execSync('git diff --cached --quiet', { cwd: root });
		console.log('ℹ️  No file changes to commit; tagging current HEAD.');
	}
} catch {
	run(`git commit -m "release: ${targetVersion}"`, { mutating: true });
}

run(`git tag -a ${targetVersion} -m "Release ${targetVersion}"`, { mutating: true });
run('git push origin main --follow-tags', { mutating: true });

console.log(`\n🎉 Done! Tag ${targetVersion} pushed to GitHub.`);
console.log('GitHub Actions will automatically build and publish the Release with main.js, manifest.json, and styles.css.');
