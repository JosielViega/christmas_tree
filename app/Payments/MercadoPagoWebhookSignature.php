<?php

declare(strict_types=1);

namespace App\Payments;

final readonly class MercadoPagoWebhookSignature
{
    private function __construct(
        public string $timestamp,
        public string $digest,
    ) {
    }

    public static function parse(string $header): ?self
    {
        $values = [];
        foreach (explode(',', $header) as $part) {
            [$rawKey, $rawValue] = array_pad(explode('=', trim($part), 2), 2, '');
            $key = strtolower(trim($rawKey));
            $value = trim($rawValue);
            if (!in_array($key, ['ts', 'v1'], true)) continue;
            if ($value === '' || array_key_exists($key, $values)) return null;
            $values[$key] = $value;
        }

        $timestamp = $values['ts'] ?? '';
        $digest = strtolower($values['v1'] ?? '');
        if (preg_match('/^\d{10,16}$/D', $timestamp) !== 1 || preg_match('/^[a-f0-9]{64}$/D', $digest) !== 1) {
            return null;
        }

        return new self($timestamp, $digest);
    }
}
