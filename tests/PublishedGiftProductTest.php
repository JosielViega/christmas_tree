<?php

declare(strict_types=1);

namespace Tests;

use App\Domain\PublishedGift;
use PHPUnit\Framework\TestCase;

final class PublishedGiftProductTest extends TestCase
{
    public function testHistoricalGiftWithoutKnownProductRemainsPubliclyCompatible(): void
    {
        $gift = new PublishedGift(
            1, 2, 'GiftPublicId1234', null, 'Visitante', 'classic', 'repeated', 0, 2,
            false, 'gifts/legacy.png', str_repeat('a', 64), '2026-11-30 12:00:00.000000',
        );

        $public = $gift->toPublicArray('/api/gifts/GiftPublicId1234/texture');

        self::assertNull($public['product_code']);
        self::assertSame('/api/gifts/GiftPublicId1234/texture', $public['texture_url']);
        self::assertArrayNotHasKey('message', $public);
    }

    public function testPersistedMagicProductIsExposedToTheRenderer(): void
    {
        $gift = new PublishedGift(
            1, 2, 'GiftPublicId1234', 'magic', 'Visitante', 'magic', 'featured', 0, 2,
            true, 'gifts/magic.png', str_repeat('b', 64), '2026-12-01 12:00:00.000000',
        );

        self::assertSame('magic', $gift->toPublicArray('/texture')['product_code']);
    }
}
