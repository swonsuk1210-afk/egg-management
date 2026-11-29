<?php
/* =====================================================================
   거래처 저장 창구 (client.html 전용)
   ▶ egg_api.php 와 같은 폴더에 올리세요. 로그인(토큰)은 egg_api.php 의 것을 그대로 읽어 씁니다.
   ▶ 관리자만 볼 수 있고 고칠 수 있습니다 (매출·미수금은 민감한 정보라서).
   ▶ 거래처 기록: egg_data/clients.php  /  사업자등록증 파일: egg_data/biz/
     (egg_data 폴더는 .htaccess 로 막혀 있어 주소로 직접 열리지 않습니다)
   ▶ 매일 자동 백업: egg_data/backup/clients-날짜.php (최근 14일)
   ===================================================================== */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
date_default_timezone_set('Asia/Seoul');

define('DATA_DIR', __DIR__ . '/egg_data');
define('EGG_DB', DATA_DIR . '/db.php');
define('CL_FILE', DATA_DIR . '/clients.php');
define('BIZ_DIR', DATA_DIR . '/biz');
define('GUARD', "<?php exit; ?>\n");

function send($a) { echo json_encode($a, JSON_UNESCAPED_UNICODE); exit; }
function fail($m, $c = 200) { http_response_code($c); send(array('ok' => false, 'error' => $m)); }
function cut($s, $n) { $s = trim((string)$s); return function_exists('mb_substr') ? mb_substr($s, 0, $n, 'UTF-8') : substr($s, 0, $n * 3); }
function new_id($p) { return $p . bin2hex(function_exists('random_bytes') ? random_bytes(8) : openssl_random_pseudo_bytes(8)); }
function num($v, $max = 100000000000) { return is_numeric($v) ? max(0, min($max, (float)$v)) : 0; }
function dt($v) { $v = trim((string)$v); return preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : ''; }
function idok($v) { return is_string($v) && preg_match('/^[a-z0-9]{4,40}$/i', $v); }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('POST로만 사용할 수 있습니다', 405);
$raw = file_get_contents('php://input');
if (strlen($raw) > 6 * 1024 * 1024) fail('데이터가 너무 큽니다 (사진은 자동으로 줄여 올립니다)');
$req = json_decode($raw, true);
if (!is_array($req)) fail('요청 형식이 올바르지 않습니다');
$action = isset($req['action']) ? (string)$req['action'] : '';

/* ---------- 로그인 확인 (egg_api.php 의 로그인 기록을 읽기만 함) ---------- */
if (!is_file(EGG_DB)) fail('egg_api.php 가 먼저 한 번 실행되어야 합니다 (재고 화면에 로그인해 주세요)');
$txt = file_get_contents(EGG_DB);
if (strpos($txt, GUARD) === 0) $txt = substr($txt, strlen(GUARD));
$egg = json_decode($txt, true);
$token = isset($req['token']) ? (string)$req['token'] : '';
if (!is_array($egg) || $token === '' || !isset($egg['sessions'][$token]) || $egg['sessions'][$token]['exp'] < time()) fail('login');
if ($egg['sessions'][$token]['role'] !== 'admin') fail('관리자만 볼 수 있습니다');
$ADMIN = '관리자';
$EGG_OUT = (isset($egg['out']) && is_array($egg['out'])) ? $egg['out'] : array();
unset($egg, $txt);

if (!is_dir(BIZ_DIR) && !@mkdir(BIZ_DIR, 0755, true)) fail('egg_data/biz 폴더를 만들 수 없습니다. 폴더 권한을 확인해 주세요');
if (!is_dir(DATA_DIR . '/backup')) @mkdir(DATA_DIR . '/backup', 0755, true);

$lock = fopen(DATA_DIR . '/clients.lock', 'c');
if (!$lock || !flock($lock, LOCK_EX)) fail('저장소를 잠글 수 없습니다');

function cl_load() {
  if (!is_file(CL_FILE)) return array('rev' => 0, 'clients' => array());
  $t = file_get_contents(CL_FILE);
  if (strpos($t, GUARD) === 0) $t = substr($t, strlen(GUARD));
  $d = json_decode($t, true);
  if (!is_array($d)) fail('거래처 파일이 손상되었습니다. egg_data/clients.php 를 확인해 주세요');
  if (!isset($d['clients'])) $d['clients'] = array();
  return $d;
}
function cl_save(&$d) {
  $bk = DATA_DIR . '/backup/clients-' . date('Ymd') . '.php';
  if (!is_file($bk) && is_file(CL_FILE)) {
    @copy(CL_FILE, $bk);
    $all = glob(DATA_DIR . '/backup/clients-*.php'); if ($all) { sort($all); foreach (array_slice($all, 0, max(0, count($all) - 14)) as $f) @unlink($f); }
  }
  $d['rev'] = (int)$d['rev'] + 1;
  $tmp = CL_FILE . '.tmp';
  if (file_put_contents($tmp, GUARD . json_encode($d, JSON_UNESCAPED_UNICODE)) === false || !rename($tmp, CL_FILE)) fail('저장하지 못했습니다. 호스팅 용량·권한을 확인해 주세요');
}
function find(&$d, $id) { foreach ($d['clients'] as $i => $c) if ($c['id'] === $id) return $i; fail('거래처를 찾을 수 없습니다'); }
/* 출고 → 매출 자동 연결: 승인된 출고를 거래처 이름(또는 '다른 이름')으로 찾아, 단가표대로 매출을 만들어 넣음 */
function names_of($c) { $n = array($c['name']); foreach (explode(',', isset($c['alias']) ? $c['alias'] : '') as $a) { $a = trim($a); if ($a !== '') $n[] = $a; } return $n; }
function sync_out(&$d, $outs) {
  $changed = false; $missing = array(); $known = array();
  foreach ($d['clients'] as $ci => $c) {
    $names = names_of($c); foreach ($names as $n) $known[$n] = 1;
    $have = array(); foreach ($c['tx'] as $t) if (!empty($t['src'])) $have[$t['src']] = 1;
    $skip = isset($c['skip']) ? array_flip($c['skip']) : array(); $prices = isset($c['prices']) ? $c['prices'] : array();
    foreach ($outs as $o) {
      if (empty($o['ok']) || !isset($o['client']) || !in_array(trim($o['client']), $names, true) || empty($o['items'])) continue;
      foreach ($o['items'] as $k => $it) {
        $src = $o['id'] . '#' . $k; $qty = (int)(isset($it['qty']) ? $it['qty'] : 0);
        if ($qty <= 0 || isset($have[$src]) || isset($skip[$src])) continue;
        $nm = isset($it['name']) ? $it['name'] : ''; $pr = isset($prices[$nm]) ? (float)$prices[$nm] : 0;
        if ($pr <= 0) { $missing[$c['id']][$nm] = 1; continue; }
        $d['clients'][$ci]['tx'][] = array('id' => new_id('t'), 'type' => 'sale', 'date' => substr($o['at'], 0, 10), 'item' => $nm, 'qty' => $qty, 'amount' => (int)round($qty * $pr), 'note' => '출고 자동 연결', 'at' => date('Y-m-d H:i'), 'auto' => true, 'src' => $src);
        $changed = true;
      }
    }
  }
  $unl = array();
  foreach ($outs as $o) if (!empty($o['ok']) && isset($o['client'])) { $n = trim($o['client']); if ($n !== '' && !isset($known[$n])) $unl[$n] = (isset($unl[$n]) ? $unl[$n] : 0) + 1; }
  $u = array(); foreach ($unl as $n => $c) $u[] = array('name' => $n, 'n' => $c);
  $m = array(); foreach ($missing as $id => $arr) $m[$id] = array_keys($arr);
  if ($changed) cl_save($d);
  return array('unlinked' => $u, 'missing' => $m);
}
function doc_path($id) { foreach (array('jpg', 'png', 'pdf') as $e) if (is_file(BIZ_DIR . '/' . $id . '.' . $e)) return BIZ_DIR . '/' . $id . '.' . $e; return ''; }

$d = cl_load();

switch ($action) {
  case 'list':
    $meta = sync_out($d, $EGG_OUT);
    foreach ($d['clients'] as &$c) $c['hasDoc'] = doc_path($c['id']) !== ''; unset($c);
    send(array('ok' => true, 'rev' => $d['rev'], 'clients' => $d['clients'], 'unlinked' => $meta['unlinked'], 'missing' => $meta['missing']));

  case 'save': {   // 거래처 추가·수정
    $in = isset($req['client']) && is_array($req['client']) ? $req['client'] : fail('내용이 없습니다');
    $name = cut(isset($in['name']) ? $in['name'] : '', 60); if ($name === '') fail('상호(거래처 이름)를 적어 주세요');
    $f = array('name' => $name);
    $txtf = array('ceo' => 30, 'bizNo' => 20, 'bizType' => 40, 'bizItem' => 40, 'phone' => 30, 'phone2' => 30, 'email' => 80, 'address' => 160, 'addrDetail' => 80, 'manager' => 30, 'memo' => 600, 'alias' => 120);
    foreach ($txtf as $k => $n) $f[$k] = cut(isset($in[$k]) ? $in[$k] : '', $n);
    $f['terms'] = in_array(isset($in['terms']) ? $in['terms'] : '', array('cash', 'd7', 'd15', 'd30', 'd45', 'd60'), true) ? $in['terms'] : 'd30';
    $f['grade'] = in_array(isset($in['grade']) ? $in['grade'] : '', array('A', 'B', 'C'), true) ? $in['grade'] : 'B';
    $f['status'] = in_array(isset($in['status']) ? $in['status'] : '', array('active', 'rest'), true) ? $in['status'] : 'active';
    $f['prices'] = array();
    if (isset($in['prices']) && is_array($in['prices'])) foreach ($in['prices'] as $k => $v) { $k = cut($k, 40); if ($k !== '' && is_numeric($v) && $v > 0 && count($f['prices']) < 30) $f['prices'][$k] = (float)min($v, 100000000); }
    $f['creditLimit'] = num(isset($in['creditLimit']) ? $in['creditLimit'] : 0);
    $f['nextContact'] = dt(isset($in['nextContact']) ? $in['nextContact'] : '');
    $f['since'] = dt(isset($in['since']) ? $in['since'] : '');
    if (isset($in['id']) && idok($in['id'])) {
      $i = find($d, $in['id']); $d['clients'][$i] = array_merge($d['clients'][$i], $f);
    } else {
      $f['id'] = new_id('c'); $f['tx'] = array(); $f['log'] = array(); $f['at'] = date('Y-m-d H:i'); $d['clients'][] = $f;
    }
    cl_save($d); send(array('ok' => true, 'id' => isset($f['id']) ? $f['id'] : $in['id']));
  }

  case 'delete': {
    $id = isset($req['id']) ? $req['id'] : ''; $i = find($d, $id);
    array_splice($d['clients'], $i, 1); $p = doc_path($id); if ($p) @unlink($p);
    cl_save($d); send(array('ok' => true));
  }

  case 'addtx': {   // 매출 / 수금 한 줄 추가
    $i = find($d, isset($req['id']) ? $req['id'] : '');
    $in = isset($req['tx']) && is_array($req['tx']) ? $req['tx'] : fail('내용이 없습니다');
    $type = (isset($in['type']) && $in['type'] === 'pay') ? 'pay' : 'sale';
    $date = dt(isset($in['date']) ? $in['date'] : ''); if ($date === '') fail('날짜를 확인해 주세요');
    $amt = num(isset($in['amount']) ? $in['amount'] : 0); if ($amt <= 0) fail('금액을 넣어 주세요');
    $t = array('id' => new_id('t'), 'type' => $type, 'date' => $date, 'amount' => (int)round($amt), 'note' => cut(isset($in['note']) ? $in['note'] : '', 120), 'at' => date('Y-m-d H:i'));
    if ($type === 'sale') { $t['item'] = cut(isset($in['item']) ? $in['item'] : '', 40); if ($t['item'] === '') fail('품목을 적어 주세요'); $t['qty'] = (int)num(isset($in['qty']) ? $in['qty'] : 0, 100000000); }
    else { $t['method'] = in_array(isset($in['method']) ? $in['method'] : '', array('transfer', 'cash', 'card', 'note'), true) ? $in['method'] : 'transfer'; }
    $d['clients'][$i]['tx'][] = $t; cl_save($d); send(array('ok' => true));
  }

  case 'deltx': {
    $i = find($d, isset($req['id']) ? $req['id'] : ''); $tid = isset($req['tid']) ? $req['tid'] : '';
    foreach ($d['clients'][$i]['tx'] as $x) if ($x['id'] === $tid && !empty($x['src'])) { $d['clients'][$i]['skip'][] = $x['src']; }   // 지운 자동 매출은 다시 만들지 않음
    $d['clients'][$i]['tx'] = array_values(array_filter($d['clients'][$i]['tx'], function ($x) use ($tid) { return $x['id'] !== $tid; }));
    cl_save($d); send(array('ok' => true));
  }

  case 'addlog': {   // 영업 메모(방문·통화)
    $i = find($d, isset($req['id']) ? $req['id'] : '');
    $kind = in_array(isset($req['kind']) ? $req['kind'] : '', array('visit', 'call', 'claim', 'etc'), true) ? $req['kind'] : 'etc';
    $text = cut(isset($req['text']) ? $req['text'] : '', 300); if ($text === '') fail('내용을 적어 주세요');
    $d['clients'][$i]['log'][] = array('id' => new_id('l'), 'kind' => $kind, 'text' => $text, 'at' => date('Y-m-d H:i'));
    if (isset($req['next'])) $d['clients'][$i]['nextContact'] = dt($req['next']);
    cl_save($d); send(array('ok' => true));
  }

  case 'dellog': {
    $i = find($d, isset($req['id']) ? $req['id'] : ''); $lid = isset($req['lid']) ? $req['lid'] : '';
    $d['clients'][$i]['log'] = array_values(array_filter($d['clients'][$i]['log'], function ($x) use ($lid) { return $x['id'] !== $lid; }));
    cl_save($d); send(array('ok' => true));
  }

  case 'putdoc': {   // 사업자등록증 올리기 (사진 또는 PDF)
    $id = isset($req['id']) ? $req['id'] : ''; find($d, $id);
    $data = isset($req['data']) ? (string)$req['data'] : '';
    if (!preg_match('#^data:(image/jpeg|image/png|application/pdf);base64,(.+)$#s', $data, $m)) fail('사진(JPG·PNG) 또는 PDF만 올릴 수 있습니다');
    $bin = base64_decode($m[2], true); if ($bin === false || strlen($bin) > 4 * 1024 * 1024) fail('파일이 너무 큽니다 (4MB 이하)');
    $ext = $m[1] === 'application/pdf' ? 'pdf' : ($m[1] === 'image/png' ? 'png' : 'jpg');
    if ($ext === 'pdf' && substr($bin, 0, 4) !== '%PDF') fail('PDF 파일이 아닙니다');
    if ($ext !== 'pdf' && @getimagesizefromstring($bin) === false) fail('사진 파일이 아닙니다');
    $old = doc_path($id); if ($old) @unlink($old);
    if (file_put_contents(BIZ_DIR . '/' . $id . '.' . $ext, $bin) === false) fail('파일을 저장하지 못했습니다');
    send(array('ok' => true));
  }

  case 'getdoc': {
    $id = isset($req['id']) ? $req['id'] : ''; if (!idok($id)) fail('잘못된 요청입니다');
    $p = doc_path($id); if ($p === '') fail('올려 둔 사업자등록증이 없습니다');
    $ext = pathinfo($p, PATHINFO_EXTENSION); $mime = $ext === 'pdf' ? 'application/pdf' : ($ext === 'png' ? 'image/png' : 'image/jpeg');
    send(array('ok' => true, 'data' => 'data:' . $mime . ';base64,' . base64_encode(file_get_contents($p))));
  }

  case 'deldoc': {
    $id = isset($req['id']) ? $req['id'] : ''; if (!idok($id)) fail('잘못된 요청입니다');
    $p = doc_path($id); if ($p) @unlink($p); send(array('ok' => true));
  }

  default: fail('알 수 없는 요청입니다');
}
