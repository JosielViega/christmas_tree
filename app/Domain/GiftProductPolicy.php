<?php

declare(strict_types=1);

namespace App\Domain;

final class GiftProductPolicy
{
    public const SPECIAL = 'special';
    public const PERSONALIZED = 'personalized';
    public const MAGIC = 'magic';
    public const PRODUCTS = [self::SPECIAL, self::PERSONALIZED, self::MAGIC];

    public static function isValid(string $productCode): bool
    {
        return in_array($productCode, self::PRODUCTS, true);
    }

    public static function usesCustomTexture(string $productCode): bool
    {
        return in_array($productCode, [self::PERSONALIZED, self::MAGIC], true);
    }
}
