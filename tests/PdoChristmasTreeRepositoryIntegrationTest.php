<?php

declare(strict_types=1);

namespace Tests;

use App\Core\Database;
use App\Repositories\PdoChristmasTreeRepository;
use App\Repositories\PdoChristmasTreeOrnamentRepository;
use App\Repositories\PdoChristmasTreeGiftRepository;
use App\Repositories\PdoPaymentOrderRepository;
use App\Repositories\PdoGiftPublicationRepository;
use App\Repositories\PdoPersistentTreeCredentialRepository;
use App\Repositories\PdoChristmasTreeMemoryRepository;
use App\Repositories\PdoVisitorIdentityRepository;
use App\Services\ChristmasTreeGiftService;
use App\Services\ChristmasTreeIdentityService;
use App\Services\ChristmasTreeOrnamentService;
use App\Services\GiftTextureStorage;
use App\Services\GiftPaymentService;
use App\Services\GiftProductCatalog;
use App\Services\GiftPublicationService;
use App\Services\PersistentTreeAccessService;
use App\Services\TreeOwnerSession;
use App\Services\ChristmasTreeMemoryService;
use App\Services\MemoryImageStorage;
use App\Services\VisitorIdentityService;
use App\Core\Session;
use App\Domain\PaymentCharge;
use App\Domain\VisitorAlreadyDecorated;
use Tests\Support\FakePaymentGateway;
use DateTimeImmutable;
use PHPUnit\Framework\TestCase;

final class PdoChristmasTreeRepositoryIntegrationTest extends TestCase
{
    public function testPersistentCreationAuthorizationAndSingleUseRecovery(): void
    {
        if (getenv('CHRISTMAS_TREE_MYSQL_INTEGRATION') !== '1') {
            self::markTestSkipped('Set CHRISTMAS_TREE_MYSQL_INTEGRATION=1 to run against an isolated MySQL database.');
        }

        $database = new Database([
            'host' => getenv('DB_HOST') ?: '127.0.0.1',
            'port' => (int) (getenv('DB_PORT') ?: 3306),
            'database' => getenv('DB_DATABASE') ?: '',
            'username' => getenv('DB_USERNAME') ?: '',
            'password' => getenv('DB_PASSWORD') ?: '',
            'charset' => 'utf8mb4',
        ]);
        $pdo = $database->connection();
        $treeId = null;
        $giftStorage = null;
        $giftUpload = null;

        try {
            $treeRepository = new PdoChristmasTreeRepository($database);
            $service = new ChristmasTreeIdentityService($treeRepository);
            $created = $service->create('Família Integração');
            $treeId = $created->tree->id;

            self::assertSame('Família Integração', $service->findPublic($created->tree->publicId)?->ownerName);
            self::assertTrue($service->ownerIsAuthorized($created->tree->publicId, $created->adminToken));
            self::assertFalse($service->ownerIsAuthorized($created->tree->publicId, 'token-incorreto'));

            $recovered = $service->recover($created->tree->publicId, $created->recoveryCode);
            self::assertNotNull($recovered);
            self::assertFalse($service->ownerIsAuthorized($created->tree->publicId, $created->adminToken));
            self::assertTrue($service->ownerIsAuthorized($created->tree->publicId, $recovered->adminToken));
            self::assertNull($service->recover($created->tree->publicId, $created->recoveryCode));

            $_SESSION = [];
            $persistent = new PersistentTreeAccessService(
                new PdoPersistentTreeCredentialRepository($database),
                new TreeOwnerSession(new Session(false)),
                'tree_access',
            );
            $persistentCookie = $persistent->issue($created->tree);
            $_SESSION = [];
            $restored = (new PersistentTreeAccessService(
                new PdoPersistentTreeCredentialRepository($database),
                new TreeOwnerSession(new Session(false)),
                'tree_access',
            ))->restore($persistentCookie);
            self::assertSame($created->tree->publicId, $restored?->publicId);

            $ornaments = new ChristmasTreeOrnamentService($treeRepository, new PdoChristmasTreeOrnamentRepository($database));
            $visitor = (new VisitorIdentityService(new PdoVisitorIdentityRepository($database)))->resolve(null);
            $ornament = $ornaments->create($created->tree->publicId, 'bauble_blue', 'Visitante', str_repeat('i', 16), "Feliz Natal 🎄\nCom carinho", $visitor->identityId);
            self::assertNotNull($ornament);
            self::assertTrue($ornament->created);
            self::assertCount(1, $ornaments->list($created->tree->publicId));

            $repeated = $ornaments->create($created->tree->publicId, 'bauble_blue', 'Visitante', str_repeat('i', 16), "Feliz Natal 🎄\nCom carinho", $visitor->identityId);
            self::assertFalse($repeated->created);
            self::assertSame($ornament->ornament->publicId, $repeated->ornament->publicId);
            $revealedOrnaments = new ChristmasTreeOrnamentService(
                $treeRepository,
                new PdoChristmasTreeOrnamentRepository($database),
                60,
                '2026-12-25 00:00:00',
                'America/Sao_Paulo',
                static fn (): DateTimeImmutable => new DateTimeImmutable('2026-12-25T03:00:00+00:00'),
            );
            $messageOverview = $revealedOrnaments->messageOverview($created->tree->publicId);
            self::assertSame("Feliz Natal 🎄\nCom carinho", $messageOverview->messages[0]->message);
            self::assertTrue($ornaments->delete($created->tree->publicId, $ornament->ornament->publicId));
            self::assertSame([], $ornaments->list($created->tree->publicId));
            self::assertTrue($ornaments->hasVisitorParticipated($created->tree->publicId, $visitor->identityId));
            try {
                $ornaments->create($created->tree->publicId, 'star', 'Visitante', str_repeat('k', 16), 'Nova tentativa', $visitor->identityId);
                self::fail('Deleted ornaments must not release the visitor participation marker.');
            } catch (VisitorAlreadyDecorated) {
                self::addToAssertionCount(1);
            }
            self::assertSame(0, $revealedOrnaments->messageOverview($created->tree->publicId)->messageCount);

            $giftStorage = sys_get_temp_dir() . '/gift-mysql-' . bin2hex(random_bytes(5));
            $giftUpload = tempnam(sys_get_temp_dir(), 'gift-mysql-png-');
            $image = imagecreatetruecolor(64, 64);
            imagepng($image, $giftUpload);
            $upload = ['tmp_name' => $giftUpload, 'size' => filesize($giftUpload), 'error' => UPLOAD_ERR_OK, 'name' => 'texture.png', 'type' => 'image/png'];
            $memories = new ChristmasTreeMemoryService(
                $service,
                new PdoChristmasTreeMemoryRepository($database),
                new MemoryImageStorage($giftStorage . '/memories'),
            );
            $memory = $memories->create($created->tree->publicId, 'Integração ❤️', $upload);
            self::assertSame(0, $memory?->slotIndex);
            self::assertCount(1, $memories->list($created->tree->publicId) ?? []);
            self::assertNotNull($memories->image($created->tree->publicId, (string) $memory?->publicId));
            self::assertTrue($memories->delete($created->tree->publicId, (string) $memory?->publicId));
            $gifts = new ChristmasTreeGiftService(
                $treeRepository,
                new PdoChristmasTreeGiftRepository($database),
                new GiftTextureStorage($giftStorage),
            );
            $gift = $gifts->create($created->tree->publicId, 'personalized', 'Visitante', 'classic', 'repeated', 'Mensagem privada', str_repeat('g', 16), true, $upload);
            self::assertTrue($gift->created);
            self::assertSame('draft', $gifts->findAuthorized($gift->gift->publicId, $gift->accessToken)?->status);
            $repeatedGift = $gifts->create($created->tree->publicId, 'personalized', 'Visitante', 'classic', 'repeated', 'Mensagem privada', str_repeat('g', 16), true, $upload);
            self::assertFalse($repeatedGift->created);
            self::assertSame($gift->gift->publicId, $repeatedGift->gift->publicId);
            self::assertSame('cancelled', $gifts->cancel($gift->gift->publicId, $gift->accessToken)?->status);

            $paidGift = $gifts->create($created->tree->publicId, 'magic', 'Pagador', 'magic', 'featured', 'Mensagem paga', str_repeat('h', 16), true, $upload);
            $publication = new GiftPublicationService(
                $treeRepository,
                new PdoChristmasTreeGiftRepository($database),
                new PdoGiftPublicationRepository($database),
                new GiftTextureStorage($giftStorage),
            );
            try {
                $publication->publish($paidGift->gift->publicId);
                self::fail('A draft must never be published.');
            } catch (\RuntimeException) {
                self::addToAssertionCount(1);
            }
            $gateway = new FakePaymentGateway();
            $payments = new GiftPaymentService(
                $gifts,
                new PdoPaymentOrderRepository($database),
                new GiftProductCatalog(['special' => 199, 'personalized' => 399, 'magic' => 599], 'integration'),
                $gateway,
                60,
                false,
                null,
                $publication,
            );
            $order = $payments->create($paidGift->gift->publicId, $paidGift->accessToken, 'magic', 'payer@example.com', str_repeat('j', 16));
            self::assertSame(599, $order?->amountCents);
            self::assertSame('pending', $order?->status);
            self::assertSame('draft', $gifts->cancel($paidGift->gift->publicId, $paidGift->accessToken)?->status);
            $gateway->charge = new PaymentCharge(
                (string) $order?->providerOrderId, 'PAY_INTEGRATION', (string) $order?->publicId,
                599, 'BRL', 'paid', false, null, null, null,
            );
            self::assertTrue($payments->processNotification('signed', 'request', (string) $order?->providerOrderId, '{"id":"integration"}'));
            self::assertTrue($payments->processNotification('signed', 'request', (string) $order?->providerOrderId, '{"id":"integration"}'));
            self::assertSame('published', $payments->publicationStatus($paidGift->gift->publicId, $paidGift->accessToken));
            self::assertSame(1, (int) $pdo->query('SELECT COUNT(*) FROM christmas_tree_payment_events')->fetchColumn());
            self::assertSame('published', $pdo->query("SELECT status FROM christmas_tree_gifts WHERE id = {$paidGift->gift->id}")->fetchColumn());
            self::assertSame('magic', $pdo->query("SELECT product_code FROM christmas_tree_gifts WHERE id = {$paidGift->gift->id}")->fetchColumn());
            self::assertSame(1, (int) $pdo->query("SELECT COUNT(*) FROM christmas_tree_gifts WHERE id = {$paidGift->gift->id} AND published_at IS NOT NULL")->fetchColumn());
            // Simulate a pre-09G.1 row: the paid Order remains the authority for rendering benefits.
            $pdo->exec("UPDATE christmas_tree_gifts SET product_code = NULL WHERE id = {$paidGift->gift->id}");
            $publicGifts = $publication->forTree($created->tree->publicId);
            self::assertCount(1, $publicGifts);
            self::assertSame(0, $publicGifts[0]->positionIndex);
            self::assertSame('magic', $publicGifts[0]->productCode);
            self::assertSame('magic', $publicGifts[0]->toPublicArray('/texture')['product_code']);
            self::assertArrayNotHasKey('message', $publicGifts[0]->toPublicArray('/texture'));
            self::assertSame($publicGifts[0]->publicId, $publication->publish($paidGift->gift->publicId)?->publicId);
            self::assertNotNull($publication->publicTexture($paidGift->gift->publicId));

            $gateway->charge = new PaymentCharge(
                (string) $order?->providerOrderId, 'PAY_INTEGRATION', (string) $order?->publicId,
                599, 'BRL', 'refunded', false, null, null, null,
            );
            self::assertTrue($payments->processNotification('signed', 'refund', (string) $order?->providerOrderId, '{"id":"refund"}'));
            self::assertSame([], $publication->forTree($created->tree->publicId));
            self::assertNull($publication->publicTexture($paidGift->gift->publicId));
            self::assertSame('published', $pdo->query("SELECT status FROM christmas_tree_gifts WHERE id = {$paidGift->gift->id}")->fetchColumn());
            self::assertSame(0, (int) $pdo->query("SELECT is_visible FROM christmas_tree_gifts WHERE id = {$paidGift->gift->id}")->fetchColumn());
        } finally {
            if (is_int($treeId)) {
                $pdo->exec('DELETE payment_events FROM christmas_tree_payment_events payment_events INNER JOIN christmas_tree_gift_orders gift_orders ON gift_orders.id = payment_events.order_id INNER JOIN christmas_tree_gifts gifts ON gifts.id = gift_orders.gift_id WHERE gifts.tree_id = ' . $treeId);
                $pdo->exec('DELETE gift_orders FROM christmas_tree_gift_orders gift_orders INNER JOIN christmas_tree_gifts gifts ON gifts.id = gift_orders.gift_id WHERE gifts.tree_id = ' . $treeId);
                $cleanup = $pdo->prepare('DELETE FROM christmas_trees WHERE id = :id');
                $cleanup->execute(['id' => $treeId]);
            }
            if (is_string($giftUpload) && is_file($giftUpload)) {
                unlink($giftUpload);
            }
            if (is_string($giftStorage) && is_dir($giftStorage)) {
                $iterator = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($giftStorage, \FilesystemIterator::SKIP_DOTS), \RecursiveIteratorIterator::CHILD_FIRST);
                foreach ($iterator as $item) $item->isDir() ? rmdir($item->getPathname()) : unlink($item->getPathname());
                rmdir($giftStorage);
            }
        }
    }
}
