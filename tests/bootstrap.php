<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/vendor/autoload.php';
require_once dirname(__DIR__) . '/backend/services/TicketTransitionStrategy.php';
require_once dirname(__DIR__) . '/backend/services/TicketTransitionStrategyFactory.php';
require_once dirname(__DIR__) . '/backend/services/TicketStatusPolicy.php';
require_once dirname(__DIR__) . '/backend/services/TicketEvents.php';
require_once dirname(__DIR__) . '/backend/services/DeviceEligibilityPolicy.php';
require_once dirname(__DIR__) . '/backend/helpers/Validator.php';
require_once dirname(__DIR__) . '/backend/classes/Device.php';
require_once dirname(__DIR__) . '/backend/classes/Ticket.php';
