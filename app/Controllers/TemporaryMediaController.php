<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Csrf;
use App\Core\Request;
use App\Core\Response;
use App\Services\RateLimiter;
use App\Services\TemporaryMediaStorage;
use App\Services\TreeOwnerSession;
use App\Services\ChristmasTreeIdentityService;
use RuntimeException;

final class TemporaryMediaController
{
    public function __construct(private readonly Request $request, private readonly Csrf $csrf, private readonly TreeOwnerSession $owner, private readonly ChristmasTreeIdentityService $trees, private readonly TemporaryMediaStorage $storage, private readonly RateLimiter $limiter, private readonly string $url) {}
    public function store(): Response
    {
        $tree = $this->owner->primaryPublicId();
        if (!is_string($tree) || !$this->owner->isAuthorized($tree, $this->trees)) return $this->error('owner_access_denied', 'Acesso de compartilhamento não autorizado.', 403);
        if (!$this->csrf->verify($this->request->header('X-CSRF-Token', $this->request->input('_token')))) return $this->error('csrf_failed', 'A sessão expirou. Recarregue a página e tente novamente.', 419);
        if (!$this->limiter->consume('share-media:' . $this->request->ipAddress())) return $this->error('rate_limit_exceeded', 'Muitos arquivos foram enviados recentemente.', 429);
        try { $data = $this->storage->store($this->request->file('media') ?? [], $this->url); $data['view_url'] = rtrim($this->url, '/') . '/v/' . rawurlencode($data['token']); $data['page_url'] = rtrim($this->url, '/') . '/media/' . rawurlencode($data['token']); return Response::json(['data' => $data], 201)->withHeader('Cache-Control', 'private, no-store'); } catch (RuntimeException $e) { $code = $e->getMessage(); return $this->error($code === 'quota_exceeded' ? 'quota_exceeded' : 'invalid_upload', $code === 'quota_exceeded' ? 'O armazenamento temporário está cheio.' : 'O arquivo não é um formato válido ou excede o limite.', $code === 'quota_exceeded' ? 507 : 422); }
    }
    public function download(string $token): Response { $media = $this->storage->find($token); return $media === null ? $this->error('media_not_found', 'Este link expirou ou não está disponível.', 404) : Response::download($media['path'], $media['mime'], $media['filename'], $media['size']); }
    public function view(string $token): Response
    {
        $media = $this->storage->find($token);
        if ($media === null) return $this->error('media_not_found', 'Mídia indisponível.', 404);
        $range = $this->range((int) $media['size']);
        if ($range === false) return $this->error('range_not_satisfiable', 'Intervalo inválido.', 416)->withHeader('Content-Range', 'bytes */' . $media['size']);
        return Response::inline($media['path'], $media['mime'], (int) $media['size'], $range, $this->request->method() === 'HEAD');
    }

    public function page(string $token): Response
    {
        $media = $this->storage->find($token);
        if ($media === null) return $this->error('media_not_found', 'Mídia indisponível.', 404);
        $source = '/v/' . rawurlencode($token); $download = '/d/' . rawurlencode($token);
        $title = htmlspecialchars((string) $media['filename'], ENT_QUOTES, 'UTF-8');
        $element = str_starts_with((string) $media['mime'], 'video/') ? '<video controls playsinline preload="metadata" src="' . $source . '"></video>' : '<img src="' . $source . '" alt="' . $title . '">';
        $html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' . $title . ' — Christmas Tree</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#07120d;color:#fff;font:16px system-ui;padding:20px;box-sizing:border-box}main{width:min(720px,100%);text-align:center}video,img{max-width:100%;max-height:78vh;border-radius:16px;background:#000}a{display:inline-block;margin:14px 6px 0;padding:10px 16px;border-radius:999px;color:#fff1a1;border:1px solid #fff1a144;text-decoration:none}small{display:block;color:#ffffff99;margin-top:12px}</style></head><body><main><h1>Christmas Tree</h1><div>' . $element . '</div><nav><a href="' . $source . '">Abrir arquivo original</a><a href="' . $download . '">Baixar arquivo</a></nav><small>Link temporário; expira automaticamente.</small></main></body></html>';
        return new Response($html, 200, ['Content-Type' => 'text/html; charset=UTF-8', 'Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff', 'Referrer-Policy' => 'no-referrer']);
    }

    private function range(int $size): array|false|null
    {
        $header = $this->request->header('Range'); if (!is_string($header) || $header === '') return null;
        if (preg_match('/^bytes=(\d*)-(\d*)$/', trim($header), $m) !== 1) return false;
        $start = $m[1] === '' ? max(0, $size - (int) $m[2]) : (int) $m[1]; $end = $m[2] === '' ? $size - 1 : (int) $m[2];
        if ($size < 1 || $start < 0 || $start >= $size || $end < $start) return false;
        return [$start, min($end, $size - 1)];
    }

    private function error(string $code, string $message, int $status): Response { return Response::json(['error' => ['code' => $code, 'message' => $message]], $status)->withHeader('Cache-Control', 'no-store'); }
}
