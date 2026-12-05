<?php

declare(strict_types=1);

namespace App\Core;

final class Response
{
    public function __construct(
        private readonly string $body = '',
        private readonly int $status = 200,
        private readonly array $headers = [],
        private readonly ?string $streamPath = null,
        private readonly bool $headOnly = false,
    ) {
    }

    public static function html(string $body, int $status = 200): self
    {
        return new self($body, $status, ['Content-Type' => 'text/html; charset=UTF-8']);
    }

    public static function json(array $data, int $status = 200): self
    {
        $body = json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);

        return new self($body, $status, ['Content-Type' => 'application/json; charset=UTF-8']);
    }

    public static function redirect(string $location, int $status = 302): self
    {
        if (preg_match('/[\r\n]/', $location) === 1) {
            throw new \InvalidArgumentException('Invalid redirect location.');
        }

        return new self('', $status, ['Location' => $location]);
    }

    public static function download(string $path, string $mime, string $filename, int $size): self
    {
        $safe = preg_replace('/[^A-Za-z0-9._-]+/', '-', $filename) ?: 'download';
        return new self('', 200, [
            'Content-Type' => $mime,
            'Content-Disposition' => 'attachment; filename="' . $safe . '"',
            'Content-Length' => (string) $size,
            'Cache-Control' => 'private, no-store, max-age=0',
            'X-Content-Type-Options' => 'nosniff',
            'Referrer-Policy' => 'no-referrer',
        ], $path);
    }

    public static function inline(string $path, string $mime, int $size, ?array $range = null, bool $headOnly = false): self
    {
        $start = $range[0] ?? 0;
        $end = $range[1] ?? max(0, $size - 1);
        $length = max(0, $end - $start + 1);
        $status = $range === null ? 200 : 206;
        $headers = [
            'Content-Type' => $mime,
            'Content-Disposition' => 'inline',
            'Content-Length' => (string) $length,
            'Cache-Control' => 'private, no-store, max-age=0',
            'X-Content-Type-Options' => 'nosniff',
            'Referrer-Policy' => 'no-referrer',
            'Accept-Ranges' => 'bytes',
        ];
        if ($range !== null) $headers['Content-Range'] = 'bytes ' . $start . '-' . $end . '/' . $size;
        return new self('', $status, $headers, $path, $headOnly);
    }

    public function send(): never
    {
        http_response_code($this->status);
        foreach ($this->headers as $name => $value) {
            header($name . ': ' . $value);
        }

        if ($this->streamPath !== null && !$this->headOnly) {
            $start = 0;
            if (isset($this->headers['Content-Range']) && preg_match('/^bytes (\d+)-/', $this->headers['Content-Range'], $match) === 1) $start = (int) $match[1];
            if ($start > 0) fseek($handle = fopen($this->streamPath, 'rb'), $start);
            else $handle = fopen($this->streamPath, 'rb');
            if (is_resource($handle)) { $remaining = (int) ($this->headers['Content-Length'] ?? 0); while ($remaining > 0 && !feof($handle)) { $chunk = fread($handle, min(1048576, $remaining)); if ($chunk === false || $chunk === '') break; echo $chunk; $remaining -= strlen($chunk); } fclose($handle); }
        } else {
            echo $this->body;
        }
        exit;
    }

    public function body(): string
    {
        return $this->body;
    }

    public function status(): int
    {
        return $this->status;
    }

    public function headers(): array
    {
        return $this->headers;
    }

    public function withHeader(string $name, string $value): self
    {
        return new self($this->body, $this->status, [...$this->headers, $name => $value], $this->streamPath, $this->headOnly);
    }
}
