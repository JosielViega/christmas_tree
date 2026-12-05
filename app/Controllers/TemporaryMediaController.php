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
        try { return Response::json(['data' => $this->storage->store($this->request->file('media') ?? [], $this->url)], 201)->withHeader('Cache-Control', 'private, no-store'); } catch (RuntimeException $e) { $code = $e->getMessage(); return $this->error($code === 'quota_exceeded' ? 'quota_exceeded' : 'invalid_upload', $code === 'quota_exceeded' ? 'O armazenamento temporário está cheio.' : 'O arquivo não é um formato válido ou excede o limite.', $code === 'quota_exceeded' ? 507 : 422); }
    }
    public function download(string $token): Response { $media = $this->storage->find($token); return $media === null ? $this->error('media_not_found', 'Este link expirou ou não está disponível.', 404) : Response::download($media['path'], $media['mime'], $media['filename'], $media['size']); }
    private function error(string $code, string $message, int $status): Response { return Response::json(['error' => ['code' => $code, 'message' => $message]], $status)->withHeader('Cache-Control', 'no-store'); }
}
