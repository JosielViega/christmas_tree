<?php

declare(strict_types=1);

namespace App\Domain;

enum PaymentNotificationResult: string
{
    case ACCEPTED = 'accepted';
    case GATEWAY_UNAVAILABLE = 'gateway_unavailable';
    case HMAC_MISMATCH = 'hmac_mismatch';
    case INVALID_PAYLOAD = 'invalid_payload';
    case LIVE_MODE_MISMATCH = 'live_mode_mismatch';
}
