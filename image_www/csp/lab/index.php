<?php
/**
 * Harmless CSP comparison page shared by three local virtual hosts.
 * The PHP host sends a fresh nonce in its response header and markup.
 */
$nonce = base64_encode(random_bytes(16));
$host = $_SERVER['HTTP_HOST'] ?? '';
$webPort = (string) getenv('WEB_PORT');
$phpPolicyHost = 'csp-php.test:' . $webPort;
$assetAOrigin = 'http://assets-a.test:' . $webPort;
$assetBOrigin = 'http://assets-b.test:' . $webPort;

if ($host === $phpPolicyHost) {
    header("Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-{$nonce}' {$assetAOrigin}; object-src 'none'; base-uri 'none'");
}
?>
<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <title>CSP comparison - XSS Security Lab</title>
</head>
<body>
    <h1>CSP comparison</h1>
    <p>Host: <?= htmlspecialchars($host, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') ?></p>
    <p>Mỗi script chỉ đổi trạng thái hiển thị, không gửi request hay sửa dữ liệu.</p>
    <ul>
        <li>Inline không nonce: <span id="inline">blocked</span></li>
        <li>Inline có nonce: <span id="nonce">blocked</span></li>
        <li>Inline có nonce sai: <span id="invalid-nonce">blocked</span></li>
        <li>Script cùng origin: <span id="same">blocked</span></li>
        <li>Script từ assets-a.test: <span id="external-a">blocked</span></li>
        <li>Script từ assets-b.test: <span id="external-b">blocked</span></li>
    </ul>
    <script>document.getElementById('inline').textContent = 'executed';</script>
    <script nonce="<?= htmlspecialchars($nonce, ENT_QUOTES, 'UTF-8') ?>">document.getElementById('nonce').textContent = 'executed';</script>
    <script nonce="invalid-lab-nonce">document.getElementById('invalid-nonce').textContent = 'executed';</script>
    <script src="/script-self.js"></script>
    <script src="<?= htmlspecialchars($assetAOrigin, ENT_QUOTES, 'UTF-8') ?>/script-a.js"></script>
    <script src="<?= htmlspecialchars($assetBOrigin, ENT_QUOTES, 'UTF-8') ?>/script-b.js"></script>
</body>
</html>
