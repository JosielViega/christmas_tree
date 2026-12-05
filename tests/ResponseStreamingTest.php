<?php

declare(strict_types=1);

namespace Tests;

use App\Core\Response;
use PHPUnit\Framework\TestCase;

final class ResponseStreamingTest extends TestCase
{
    public function testInlineRangeHasNativeStreamingHeaders(): void
    {
        $path = tempnam(sys_get_temp_dir(), 'media-'); file_put_contents($path, '0123456789');
        $response = Response::inline($path, 'video/mp4', 10, [2, 5]);
        self::assertSame(206, $response->status());
        self::assertSame('inline', $response->headers()['Content-Disposition']);
        self::assertSame('bytes 2-5/10', $response->headers()['Content-Range']);
        self::assertSame('4', $response->headers()['Content-Length']);
        self::assertSame('bytes', $response->headers()['Accept-Ranges']);
        @unlink($path);
    }

    public function testDownloadRemainsAttachment(): void
    {
        $response = Response::download(__FILE__, 'image/png', 'card.png', filesize(__FILE__));
        self::assertStringStartsWith('attachment;', $response->headers()['Content-Disposition']);
    }
}
