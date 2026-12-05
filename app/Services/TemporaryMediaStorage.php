<?php

declare(strict_types=1);

namespace App\Services;

use RuntimeException;

final class TemporaryMediaStorage
{
    private const PNG = 'image/png';
    private const MP4 = 'video/mp4';
    private const WEBM = 'video/webm';

    public function __construct(
        private readonly string $root,
        private readonly int $pngLimit = 5242880,
        private readonly int $videoLimit = 15728640,
        private readonly int $quota = 262144000,
        private readonly int $ttl = 1800,
    ) {
    }

    /** @param array<string,mixed> $upload @return array{token:string,url:string,expires_at:string,mime:string,size:int,filename:string} */
    public function store(array $upload, string $publicUrl): array
    {
        $tmp = is_string($upload['tmp_name'] ?? null) ? $upload['tmp_name'] : '';
        $size = (int) ($upload['size'] ?? 0);
        if (($upload['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || $tmp === '' || !is_file($tmp) || $size < 1) {
            throw new RuntimeException('invalid_upload');
        }
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($tmp) ?: '';
        $limit = $mime === self::PNG ? $this->pngLimit : (($mime === self::MP4 || $mime === self::WEBM) ? $this->videoLimit : 0);
        if ($limit === 0 || $size > $limit || $size !== filesize($tmp)) throw new RuntimeException('invalid_upload');
        if (!$this->signatureMatches($tmp, $mime)) throw new RuntimeException('invalid_upload');
        $this->ensureRoot();
        $lock = fopen($this->root . DIRECTORY_SEPARATOR . '.quota.lock', 'c+');
        if ($lock === false || !flock($lock, LOCK_EX)) throw new RuntimeException('storage_unavailable');
        try {
            $this->cleanupExpiredLocked();
            if ($this->currentSize() + $size > $this->quota) throw new RuntimeException('quota_exceeded');
            $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
            $hash = hash('sha256', $token);
            $extension = $mime === self::PNG ? 'png' : ($mime === self::MP4 ? 'mp4' : 'webm');
            $name = $hash . '.' . $extension;
            $path = $this->root . DIRECTORY_SEPARATOR . $name;
            if (!move_uploaded_file($tmp, $path) && !rename($tmp, $path)) throw new RuntimeException('storage_unavailable');
            chmod($path, 0640);
            $expires = time() + $this->ttl;
            $meta = ['hash' => $hash, 'file' => $name, 'mime' => $mime, 'size' => $size, 'expires_at' => $expires, 'filename' => $this->downloadName((string) ($upload['name'] ?? ''), $extension)];
            if (file_put_contents($path . '.json', json_encode($meta, JSON_THROW_ON_ERROR), LOCK_EX) === false) { @unlink($path); throw new RuntimeException('storage_unavailable'); }
            return ['token' => $token, 'url' => rtrim($publicUrl, '/') . '/d/' . rawurlencode($token), 'expires_at' => gmdate(DATE_ATOM, $expires), 'mime' => $mime, 'size' => $size, 'filename' => $meta['filename']];
        } finally { flock($lock, LOCK_UN); fclose($lock); }
    }

    public function find(string $token): ?array
    {
        if (!preg_match('/^[A-Za-z0-9_-]{43}$/D', $token)) return null;
        $hash = hash('sha256', $token); $matches = glob($this->root . DIRECTORY_SEPARATOR . $hash . '.*.json') ?: [];
        foreach ($matches as $metaPath) { $meta = json_decode((string) file_get_contents($metaPath), true); if (!is_array($meta) || !hash_equals($hash, (string) ($meta['hash'] ?? '')) || (int) ($meta['expires_at'] ?? 0) < time()) return null; $path = $this->root . DIRECTORY_SEPARATOR . (string) ($meta['file'] ?? ''); if (!is_file($path)) return null; return ['path' => $path, 'mime' => (string) $meta['mime'], 'size' => (int) $meta['size'], 'filename' => (string) $meta['filename']]; }
        return null;
    }

    public function cleanup(): int
    {
        $this->ensureRoot(); $count = 0; foreach (glob($this->root . DIRECTORY_SEPARATOR . '*.json') ?: [] as $metaPath) { $meta = json_decode((string) file_get_contents($metaPath), true); if (!is_array($meta) || (int) ($meta['expires_at'] ?? 0) < time()) { $file = $this->root . DIRECTORY_SEPARATOR . (string) ($meta['file'] ?? ''); @unlink($file); @unlink($metaPath); $count++; } } return $count;
    }

    private function signatureMatches(string $path, string $mime): bool { $head = file_get_contents($path, false, null, 0, 16); return $mime === self::PNG ? $head === "\x89PNG\r\n\x1a\n" : ($mime === self::WEBM ? str_starts_with((string) $head, "\x1A\x45\xDF\xA3") : str_contains((string) file_get_contents($path, false, null, 4, 8), 'ftyp')); }
    private function ensureRoot(): void { if (!is_dir($this->root) && !mkdir($this->root, 0770, true) && !is_dir($this->root)) throw new RuntimeException('storage_unavailable'); }
    private function currentSize(): int { $sum = 0; foreach (glob($this->root . DIRECTORY_SEPARATOR . '*.{png,mp4,webm}', GLOB_BRACE) ?: [] as $file) $sum += (int) filesize($file); return $sum; }
    private function cleanupExpiredLocked(): void { $this->cleanup(); }
    private function downloadName(string $name, string $extension): string { $base = pathinfo($name, PATHINFO_FILENAME); $base = preg_replace('/[^a-zA-Z0-9_-]+/', '-', $base) ?: 'christmas-tree'; return substr($base, 0, 64) . '.' . $extension; }
}
