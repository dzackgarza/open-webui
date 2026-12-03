import { readFileSync, writeFileSync } from 'node:fs';

let count = 0;
const page = readFileSync('build/index.html', 'utf8')
	.replace('<head>', '<head><meta name="cos-chat-nonce" content="__COS_NONCE__" />')
	.replace(/<link rel="manifest"[^>]*>/, '')
	.replace(/<script>([\s\S]*?)<\/script>/g, (_tag, body) => {
		writeFileSync(`build/inline-${++count}.js`, body);
		return `<script src="/inline-${count}.js"></script>`;
	});
writeFileSync('build/index.html', page);
