<?php
/* =====================================================================
   계란 입출고 저장 창구 (카페24 등 PHP 호스팅용)
   ---------------------------------------------------------------------
   ▶ 올리는 방법: 이 파일을 egg-out.html, egg-in.html 과 "같은 폴더"에 올리세요.
   ▶ 데이터는 같은 폴더에 자동으로 생기는 egg_data/db.php 에 저장됩니다.
     (파일 앞에 <?php exit; ?> 가 붙어 있어서 주소로 열어도 내용이 안 보입니다)
   ▶ 처음 비밀번호: 직원 1111 / 관리자 0000 → 관리자로 로그인해서 꼭 바꾸세요.
   ▶ 비밀번호를 잊어버리면: FTP로 egg_data/db.php 를 지우면 처음 상태로 돌아갑니다.
     (저장 내역도 같이 지워지니, 먼저 관리자 💾 백업을 받아 두세요)
   ===================================================================== */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
date_default_timezone_set('Asia/Seoul');

define('DATA_DIR', __DIR__ . '/egg_data');
define('DB_FILE', DATA_DIR . '/db.php');
define('GUARD', "<?php exit; ?>\n");
define('SESSION_HOURS', 12);       // 로그인 유지 시간
define('MAX_FAILS', 10);           // 비밀번호 10번 틀리면
define('LOCK_MINUTES', 10);        // 10분 동안 로그인 막기

function send($a) { echo json_encode($a, JSON_UNESCAPED_UNICODE); exit; }
function fail($msg, $code = 200) { http_response_code($code); send(array('ok' => false, 'error' => $msg)); }
function cut($s, $n) { $s = trim((string)$s); return function_exists('mb_substr') ? mb_substr($s, 0, $n, 'UTF-8') : substr($s, 0, $n * 3); }
function new_id($p) { return $p . bin2hex(function_exists('random_bytes') ? random_bytes(8) : openssl_random_pseudo_bytes(8)); }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('POST로만 사용할 수 있습니다', 405);
$raw = file_get_contents('php://input');
if (strlen($raw) > 4 * 1024 * 1024) fail('데이터가 너무 큽니다');
$req = json_decode($raw, true);
if (!is_array($req)) fail('요청 형식이 올바르지 않습니다');
$action = isset($req['action']) ? (string)$req['action'] : '';

/* ---------- 저장 폴더 준비 ---------- */
if (!is_dir(DATA_DIR) && !@mkdir(DATA_DIR, 0755, true)) fail('egg_data 폴더를 만들 수 없습니다. 호스팅 폴더 권한을 확인해 주세요');
if (!file_exists(DATA_DIR . '/.htaccess')) @file_put_contents(DATA_DIR . '/.htaccess', "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nOrder deny,allow\nDeny from all\n</IfModule>\n");
if (!file_exists(DATA_DIR . '/index.html')) @file_put_contents(DATA_DIR . '/index.html', '');

/* ---------- 동시에 여러 명이 저장해도 안 꼬이게 잠금 ---------- */
$lock = fopen(DATA_DIR . '/db.lock', 'c');
if (!$lock || !flock($lock, LOCK_EX)) fail('저장소를 잠글 수 없습니다');

function db_load() {
  if (is_file(DB_FILE)) {
    $txt = file_get_contents(DB_FILE);
    if (strpos($txt, GUARD) === 0) $txt = substr($txt, strlen(GUARD));
    $db = json_decode($txt, true);
    if (is_array($db)) return $db;
    fail('저장 파일이 손상되었습니다. egg_data/db.php 를 확인해 주세요');
  }
  return array(
    'rev' => 0, 'out' => array(), 'in' => array(), 'vehicles' => array(),
    'pw' => array('staff' => password_hash('1111', PASSWORD_DEFAULT), 'admin' => password_hash('0000', PASSWORD_DEFAULT)),
    'pwDefault' => true, 'sessions' => array(), 'fails' => array(),
    'menu' => null, 'adjust' => array(), 'settings' => null,
  );
}
function db_save(&$db) {
  $tmp = DB_FILE . '.tmp';
  if (file_put_contents($tmp, GUARD . json_encode($db, JSON_UNESCAPED_UNICODE)) === false || !rename($tmp, DB_FILE)) fail('저장하지 못했습니다. 호스팅 용량·권한을 확인해 주세요');
}
function data_of($db, $extra = array()) {
  return array_merge(array('ok' => true, 'rev' => $db['rev'], 'out' => $db['out'], 'in' => $db['in'], 'vehicles' => $db['vehicles'],
    'menu' => isset($db['menu']) ? $db['menu'] : null, 'adjust' => isset($db['adjust']) ? $db['adjust'] : array(),
    'settings' => isset($db['settings']) ? $db['settings'] : null), $extra);
}
function changed(&$db) { $db['rev'] = (int)$db['rev'] + 1; db_save($db); }

/* ---------- 내역 정리 (이상한 값이 저장되지 않게) ---------- */
function clean_entry($e, $role, $keepOk = false) {
  if (!is_array($e)) fail('내역 형식이 올바르지 않습니다');
  $client = cut(isset($e['client']) ? $e['client'] : '', 60);
  if ($client === '') fail('이름이 비어 있습니다');
  if (!isset($e['items']) || !is_array($e['items'])) fail('품목 형식이 올바르지 않습니다');
  $items = array();
  foreach ($e['items'] as $it) {
    if (!is_array($it)) continue;
    $name = cut(isset($it['name']) ? $it['name'] : '', 60);
    if ($name === '') continue;
    $ld = isset($it['layDate']) ? cut($it['layDate'], 40) : '';
    $row = array('name' => $name, 'qty' => max(0, (int)(isset($it['qty']) ? $it['qty'] : 0)), 'layDate' => $ld === '' ? null : $ld, 'note' => cut(isset($it['note']) ? $it['note'] : '', 200));
    foreach (array('p34', 'p44') as $k) { $v = (int)(isset($it[$k]) ? $it[$k] : 0); if ($v > 0) $row[$k] = $v; }
    $items[] = $row;
  }
  if (!$items) fail('품목이 없습니다');
  $r = array('id' => (isset($e['id']) && preg_match('/^[a-z0-9]{4,40}$/i', (string)$e['id'])) ? (string)$e['id'] : new_id('e'), 'client' => $client, 'items' => $items);
  if (!empty($e['vehicle'])) $r['vehicle'] = cut($e['vehicle'], 20);
  $r['at'] = isset($e['at']) ? cut($e['at'], 20) : date('Y-m-d H:i');
  $r['by'] = isset($e['by']) ? cut($e['by'], 10) : $role;
  if ($keepOk && isset($e['chk']) && is_array($e['chk'])) { $c = clean_chk($e['chk'], $items, $role); if ($c) $r['chk'] = $c; }
  $r['ok'] = $keepOk && !empty($e['ok']);
  if ($r['ok']) { $r['okAt'] = isset($e['okAt']) ? cut($e['okAt'], 20) : date('Y-m-d H:i'); $r['okBy'] = 'admin'; }
  return $r;
}
/* 출고 검수 결과 정리: 품목 순서대로 실제 수량 */
function clean_chk($c, $items, $role) {
  if (!is_array($c)) return null;
  $q = array(); $diff = false;
  foreach ($items as $i => $it) {
    $v = (isset($c['items']) && is_array($c['items']) && isset($c['items'][$i])) ? max(0, (int)$c['items'][$i]) : (int)$it['qty'];
    if ($v !== (int)$it['qty']) $diff = true;
    $q[] = $v;
  }
  $checks = array();
  foreach (array('lay', 'sort', 'pack', 'load') as $k) $checks[$k] = !empty($c['checks'][$k]);
  return array('done' => true, 'items' => $q, 'diff' => $diff, 'broken' => max(0, (int)(isset($c['broken']) ? $c['broken'] : 0)),
    'checks' => $checks, 'who' => cut(isset($c['who']) ? $c['who'] : '', 20), 'note' => cut(isset($c['note']) ? $c['note'] : '', 200),
    'at' => isset($c['at']) ? cut($c['at'], 20) : date('Y-m-d H:i'), 'by' => isset($c['by']) ? cut($c['by'], 10) : $role);
}
function clean_list($list, $role) {
  $out = array();
  if (is_array($list)) foreach ($list as $e) { if (is_array($e) && !empty($e['items'])) $out[] = clean_entry($e, $role, true); }
  return $out;
}
function clean_menu($menu) {
  if (!is_array($menu)) return null;
  $res = array();
  foreach (array('out', 'in') as $m) {
    if (!isset($menu[$m]) || !is_array($menu[$m])) continue;
    $list = array(); $seen = array();
    foreach ($menu[$m] as $it) {
      if (!is_array($it)) continue;
      $name = cut(isset($it['name']) ? $it['name'] : '', 40);
      if ($name === '' || isset($seen[$name])) continue;
      $seen[$name] = 1;
      $row = array('name' => $name, 'eggs' => max(0, min(100000, (int)(isset($it['eggs']) ? $it['eggs'] : 0))), 'group' => cut(isset($it['group']) ? $it['group'] : '', 20));
      $btns = array();
      if (isset($it['btns']) && is_array($it['btns'])) foreach ($it['btns'] as $b) { $b = (int)$b; if ($b > 0 && $b < 1000000 && count($btns) < 6) $btns[] = $b; }
      if ($btns) $row['btns'] = $btns;
      $list[] = $row;
      if (count($list) >= 80) break;
    }
    if ($list) $res[$m] = $list;
  }
  return $res ? $res : null;
}
function clean_adjust($list) {
  $out = array();
  if (is_array($list)) foreach ($list as $a) {
    if (!is_array($a)) continue;
    $g = cut(isset($a['group']) ? $a['group'] : '', 20); if ($g === '') continue;
    $out[] = array('id' => (isset($a['id']) && preg_match('/^[a-z0-9]{4,40}$/i', (string)$a['id'])) ? (string)$a['id'] : new_id('a'), 'group' => $g,
      'delta' => (int)(isset($a['delta']) ? $a['delta'] : 0), 'note' => cut(isset($a['note']) ? $a['note'] : '', 100), 'at' => isset($a['at']) ? cut($a['at'], 20) : date('Y-m-d H:i'));
  }
  return array_slice($out, -500);
}
function clean_settings($st) {
  if (!is_array($st)) return null;
  $safety = array();
  if (isset($st['safety']) && is_array($st['safety'])) foreach ($st['safety'] as $g => $v) { $g = cut($g, 20); $v = (int)$v; if ($g !== '' && $v > 0) $safety[$g] = min($v, 1000000); if (count($safety) >= 50) break; }
  $days = isset($st['fifoDays']) ? (int)$st['fifoDays'] : 3;
  return array('safety' => (object)$safety, 'fifoDays' => max(1, min(60, $days)));
}
function mode_of($req) {
  $m = isset($req['m']) ? $req['m'] : '';
  if ($m !== 'out' && $m !== 'in') fail('구분(출고/입고)이 올바르지 않습니다');
  return $m;
}

$db = db_load();

/* 만료된 로그인 정리 */
$now = time();
foreach ($db['sessions'] as $t => $s) if ($s['exp'] < $now) unset($db['sessions'][$t]);

/* ---------- 로그인 ---------- */
if ($action === 'login') {
  $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '-';
  $f = isset($db['fails'][$ip]) ? $db['fails'][$ip] : array('n' => 0, 't' => 0);
  if ($f['n'] >= MAX_FAILS && $now - $f['t'] < LOCK_MINUTES * 60) fail('비밀번호를 여러 번 틀려서 ' . LOCK_MINUTES . '분 동안 막혔습니다. 잠시 후 다시 해 주세요');
  $role = isset($req['role']) ? $req['role'] : '';
  if ($role !== 'staff' && $role !== 'admin') fail('직원/관리자를 선택해 주세요');
  if (!password_verify((string)(isset($req['pw']) ? $req['pw'] : ''), $db['pw'][$role])) {
    $db['fails'][$ip] = array('n' => ($now - $f['t'] < LOCK_MINUTES * 60 ? $f['n'] : 0) + 1, 't' => $now);
    db_save($db); sleep(1);
    fail('비밀번호가 맞지 않습니다');
  }
  unset($db['fails'][$ip]);
  $token = new_id('t');
  $db['sessions'][$token] = array('role' => $role, 'exp' => $now + SESSION_HOURS * 3600);
  db_save($db);
  send(data_of($db, array('token' => $token, 'role' => $role, 'defaultPw' => !empty($db['pwDefault']))));
}

/* ---------- 여기부터는 로그인한 사람만 ---------- */
$token = isset($req['token']) ? (string)$req['token'] : '';
if ($token === '' || !isset($db['sessions'][$token])) fail('login');
$role = $db['sessions'][$token]['role'];
if ($db['sessions'][$token]['exp'] - $now < (SESSION_HOURS - 1) * 3600) {   // 켜 두는 동안은 자동 연장 (모니터용)
  $db['sessions'][$token]['exp'] = $now + SESSION_HOURS * 3600; db_save($db);
}
function need_admin($role) { if ($role !== 'admin') fail('관리자만 할 수 있습니다'); }

switch ($action) {
  case 'logout':
    unset($db['sessions'][$token]); db_save($db);
    send(array('ok' => true));

  case 'load':
    send(data_of($db, array('role' => $role)));

  case 'rev':      // 바뀐 게 있는지만 빠르게 확인 (전광판 5~10초 새로고침용)
    send(array('ok' => true, 'rev' => $db['rev']));

  case 'setsettings': // 안전재고·선입선출 기준 (관리자)
    need_admin($role);
    $db['settings'] = clean_settings(isset($req['settings']) ? $req['settings'] : null); changed($db);
    send(data_of($db));

  case 'add':      // 새 내역 저장 (직원·관리자)
    $m = mode_of($req);
    $e = clean_entry(isset($req['entry']) ? $req['entry'] : null, $role);
    $e['id'] = new_id('e'); $e['ok'] = false;
    $db[$m][] = $e; changed($db);
    send(data_of($db));

  case 'update':   // 저장된 내역 수정 (직원·관리자)
    $m = mode_of($req);
    $id = isset($req['id']) ? (string)$req['id'] : '';
    $e = clean_entry(isset($req['entry']) ? $req['entry'] : null, $role);
    $found = false;
    foreach ($db[$m] as $i => $old) {
      if ($old['id'] === $id) {
        $e['id'] = $id; $e['at'] = $old['at']; $e['by'] = $old['by']; $e['editedAt'] = date('Y-m-d H:i'); $e['editedBy'] = $role;
        // 직원이 고치면 다시 승인 대기, 관리자가 고치면 승인 상태 유지
        if ($role === 'admin' && !empty($old['ok'])) { $e['ok'] = true; $e['okAt'] = $old['okAt']; $e['okBy'] = $old['okBy']; } else { $e['ok'] = false; unset($e['okAt'], $e['okBy']); }
        $db[$m][$i] = $e; $found = true; break;
      }
    }
    if (!$found) { $e['id'] = new_id('e'); $e['ok'] = false; unset($e['okAt'], $e['okBy']); $db[$m][] = $e; }   // 그사이 지워졌으면 새로 추가
    changed($db);
    send(data_of($db));

  case 'delete':   // 내역 1건 삭제 (관리자)
    need_admin($role);
    $m = mode_of($req); $id = isset($req['id']) ? (string)$req['id'] : '';
    $db[$m] = array_values(array_filter($db[$m], function ($x) use ($id) { return $x['id'] !== $id; }));
    changed($db);
    send(data_of($db));

  case 'clear':    // 전체 삭제 (관리자)
    need_admin($role);
    $m = mode_of($req);
    $db[$m] = array(); changed($db);
    send(data_of($db));

  case 'vehicles': // 차량 목록 저장 (직원·관리자)
    $list = array();
    if (isset($req['list']) && is_array($req['list'])) foreach ($req['list'] as $v) { $v = cut($v, 20); if ($v !== '' && !in_array($v, $list, true)) $list[] = $v; }
    $db['vehicles'] = array_slice($list, 0, 100); changed($db);
    send(data_of($db));

  case 'restore':  // 백업 복원 (관리자)
    need_admin($role);
    if (isset($req['out']) && is_array($req['out'])) $db['out'] = clean_list($req['out'], $role);
    if (isset($req['in']) && is_array($req['in'])) $db['in'] = clean_list($req['in'], $role);
    if (array_key_exists('menu', $req)) $db['menu'] = clean_menu($req['menu']);
    if (isset($req['settings']) && is_array($req['settings'])) $db['settings'] = clean_settings($req['settings']);
    if (isset($req['adjust']) && is_array($req['adjust'])) $db['adjust'] = clean_adjust($req['adjust']);
    if (isset($req['vehicles']) && is_array($req['vehicles'])) { $vs = array(); foreach ($req['vehicles'] as $v) { $v = cut($v, 20); if ($v !== '' && !in_array($v, $vs, true)) $vs[] = $v; } $db['vehicles'] = $vs; }
    changed($db);
    send(data_of($db));

  case 'approve':  // 승인 / 승인 취소 (관리자)
    need_admin($role);
    $m = mode_of($req); $id = isset($req['id']) ? (string)$req['id'] : ''; $ok = !empty($req['ok']);
    foreach ($db[$m] as $i => $x) if ($x['id'] === $id) {
      $db[$m][$i]['ok'] = $ok;
      if ($ok) { $db[$m][$i]['okAt'] = date('Y-m-d H:i'); $db[$m][$i]['okBy'] = 'admin'; } else unset($db[$m][$i]['okAt'], $db[$m][$i]['okBy']);
    }
    changed($db);
    send(data_of($db));

  case 'inspect':  // 출고 검수 완료 (직원·관리자) / 검수 취소 (관리자)
    $id = isset($req['id']) ? (string)$req['id'] : '';
    $found = false;
    foreach ($db['out'] as $i => $x) if ($x['id'] === $id) {
      $found = true;
      if (!empty($req['cancel'])) { need_admin($role); unset($db['out'][$i]['chk']); break; }
      $c = clean_chk(isset($req['chk']) ? $req['chk'] : null, $x['items'], $role);
      if (!$c) fail('검수 내용이 올바르지 않습니다');
      unset($c['at'], $c['by']); $c['at'] = date('Y-m-d H:i'); $c['by'] = $role;
      $db['out'][$i]['chk'] = $c;
      // 승인된 뒤 검수에서 수량이 다르게 나오면 다시 승인 받도록
      if ($c['diff'] && !empty($x['ok'])) { $db['out'][$i]['ok'] = false; unset($db['out'][$i]['okAt'], $db['out'][$i]['okBy']); }
      break;
    }
    if (!$found) fail('출고 내역을 찾을 수 없습니다 (그사이 수정·삭제되었을 수 있어요)');
    changed($db);
    send(data_of($db));

  case 'approveall': // 대기 중인 것 모두 승인 (관리자)
    need_admin($role);
    foreach (array('out', 'in') as $m) foreach ($db[$m] as $i => $x) if (empty($x['ok'])) { $db[$m][$i]['ok'] = true; $db[$m][$i]['okAt'] = date('Y-m-d H:i'); $db[$m][$i]['okBy'] = 'admin'; }
    changed($db);
    send(data_of($db));

  case 'setmenu':  // 품목 설정 저장 (관리자)
    need_admin($role);
    $db['menu'] = clean_menu(isset($req['menu']) ? $req['menu'] : null); changed($db);
    send(data_of($db));

  case 'adjust':   // 재고 조정 추가 (관리자)
    need_admin($role);
    if (!isset($db['adjust'])) $db['adjust'] = array();
    $a = clean_adjust(array(array('group' => isset($req['group']) ? $req['group'] : '', 'delta' => isset($req['delta']) ? $req['delta'] : 0, 'note' => isset($req['note']) ? $req['note'] : '')));
    if (!$a) fail('재고 묶음을 선택해 주세요');
    $db['adjust'][] = $a[0]; $db['adjust'] = array_slice($db['adjust'], -500); changed($db);
    send(data_of($db));

  case 'deladjust': // 재고 조정 삭제 (관리자)
    need_admin($role);
    $id = isset($req['id']) ? (string)$req['id'] : '';
    $db['adjust'] = array_values(array_filter(isset($db['adjust']) ? $db['adjust'] : array(), function ($x) use ($id) { return $x['id'] !== $id; }));
    changed($db);
    send(data_of($db));

  case 'setpw':    // 비밀번호 변경 (관리자)
    need_admin($role);
    $a = isset($req['staff']) ? trim((string)$req['staff']) : '';
    $b = isset($req['admin']) ? trim((string)$req['admin']) : '';
    if ($a === '' && $b === '') fail('바뀐 내용이 없습니다');
    if (($a !== '' && strlen($a) < 4) || ($b !== '' && strlen($b) < 4)) fail('비밀번호는 4자리 이상으로 해 주세요');
    $sameA = $a !== '' ? $a : null; $sameB = $b !== '' ? $b : null;
    if (($sameA !== null && $sameB !== null && $sameA === $sameB) ||
        ($sameA !== null && $sameB === null && password_verify($sameA, $db['pw']['admin'])) ||
        ($sameB !== null && $sameA === null && password_verify($sameB, $db['pw']['staff']))) fail('직원과 관리자 비밀번호는 서로 달라야 합니다');
    if ($a !== '') $db['pw']['staff'] = password_hash($a, PASSWORD_DEFAULT);
    if ($b !== '') $db['pw']['admin'] = password_hash($b, PASSWORD_DEFAULT);
    $db['pwDefault'] = false;
    // 비밀번호를 바꾸면 나 말고 다른 기기는 모두 다시 로그인
    foreach ($db['sessions'] as $t => $s) if ($t !== $token) unset($db['sessions'][$t]);
    db_save($db);
    send(array('ok' => true));
}
fail('알 수 없는 요청입니다');
