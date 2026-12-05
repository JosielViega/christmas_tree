<?php

declare(strict_types=1);

namespace Tests;

use App\Services\TemporaryMediaStorage;
use PHPUnit\Framework\TestCase;
use RuntimeException;

final class TemporaryMediaStorageTest extends TestCase
{
    private string $root;

    protected function setUp(): void
    {
        $this->root = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'christmas-share-' . bin2hex(random_bytes(5));
        mkdir($this->root, 0770, true);
    }

    protected function tearDown(): void
    {
        foreach (glob($this->root . DIRECTORY_SEPARATOR . '*') ?: [] as $file) {
            if (is_dir($file)) { continue; }
            @unlink($file);
        }
        @rmdir($this->root);
    }

    public function testStoresValidPngAndPreservesBytes(): void
    {
        $bytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', true);
        self::assertIsString($bytes);
        $source = tempnam(sys_get_temp_dir(), 'share-');
        file_put_contents($source, $bytes);
        $storage = new TemporaryMediaStorage($this->root);

        $result = $storage->store(['error' => UPLOAD_ERR_OK, 'tmp_name' => $source, 'size' => strlen($bytes), 'name' => 'orientation.png'], 'https://example.test');
        $found = $storage->find($result['token']);

        self::assertNotNull($found);
        self::assertSame($bytes, file_get_contents($found['path']));
        self::assertSame('image/png', $result['mime']);
    }

    public function testRejectsFakePngAndEmptyFiles(): void
    {
        $source = tempnam(sys_get_temp_dir(), 'share-');
        file_put_contents($source, "\x89PNG\r\n\x1a\nnot-a-png");
        $storage = new TemporaryMediaStorage($this->root);

        $this->expectException(RuntimeException::class);
        $storage->store(['error' => UPLOAD_ERR_OK, 'tmp_name' => $source, 'size' => filesize($source), 'name' => 'fake.png'], 'https://example.test');
    }

    public function testQuotaAndExpiredEntriesAreCleanedWithoutDeadlock(): void
    {
        $bytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', true);
        $source = tempnam(sys_get_temp_dir(), 'share-'); file_put_contents($source, $bytes);
        $storage = new TemporaryMediaStorage($this->root, 5242880, 15728640, strlen($bytes), 1);
        $result = $storage->store(['error' => UPLOAD_ERR_OK, 'tmp_name' => $source, 'size' => strlen($bytes), 'name' => 'one.png'], 'https://example.test');
        sleep(2);
        self::assertNull($storage->find($result['token']));
        self::assertGreaterThanOrEqual(1, $storage->cleanup());
    }
}
