"""One-shot future coordinator. All actual I/O is gated by reviewed constants.
No network code: only a separately admitted launcher could make reads.
"""
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import signal
import stat
import subprocess
import sys
import time
from urllib.parse import urlsplit

HELD_CONTEXT_ENABLED = False
APPROVED_OWNER_RECEIPT_SHA256 = None
APPROVED_PLATFORM_REVIEW_SHA256 = None
SCOPE = 'dd0f06ad3e331af4d1b47a857333085c29ac8c65fff3329b89bb40583cd41ec0'
NODE = {'bytes': 129068136, 'sha256': '564f3d4289b0ce68b048c6ec3555e7b37154ff4419409c7f1319ab211609d9cd'}
CA = {'bytes': 1309, 'sha256': '7fa2d7d439db8bfa7c191457e61af5e3f4eb412314eb148766ac09e93786e4c3', 'uid': 65534, 'mode': 0o644}
PRIOR_OWNER = '110fb3af341cc6ba9b74bb486522e0f787eb559efcc0192c082b9d8db3569f61'
PRIOR_REVIEW = 'cbe677a0f58856c99c5f113040b8d9a02d7f4cc0c9710e4b43f6949051d802f3'
PREFIX = 'base-2027-01-01-aero-first-cross-pool-state'
REVIEW_NAME = PREFIX + '-actual-platform-review.json'
SOURCE_FILES = {
    'context': 'aero-first-cross-pool-state-actual-context.mjs',
    'launcher': 'aero-first-cross-pool-state-actual-launcher.mjs',
    'wireRunner': 'aero-first-cross-pool-state-actual-runner.mjs',
    'scopePlan': 'aero-first-cross-pool-state-plan.mjs',
    'responseDecoder': 'aero-first-cross-pool-actual-response.mjs',
}
RESPONSE = '61d8fb5246d7aeef345dd6419d8ad53a3617c5467d49fcac96bb6d853c068f35'
PLAN = 'c24d3e5edfae68b15bba73109c38b7972d7df13ca53db579de53be4a65cf148f'
ALIASES = ('HTTPS_PROXY', 'https_proxy', 'NODE_EXTRA_CA_CERTS', 'CODEX_PROXY_CERT', 'SSL_CERT_FILE', 'NODE_USE_ENV_PROXY')

class Refused(Exception):
    pass

class HolderInterrupted(BaseException):
    pass

def need(condition):
    if not condition:
        raise Refused('held_context_refused')

def digest(data):
    return hashlib.sha256(data).hexdigest()

def is_digest(value):
    return type(value) is str and re.fullmatch('[0-9a-f]{64}', value) is not None

def own(value, keys):
    return type(value) is dict and set(value) == set(keys)

def canonical(value):
    return (json.dumps(value, separators=(',', ':'), ensure_ascii=False, allow_nan=False) + '\n').encode('utf-8')

def reject_duplicates(pairs):
    out = {}
    for k, v in pairs:
        if k in out:
            raise Refused('held_context_refused')
        out[k] = v
    return out

def parse_canonical(raw):
    need(type(raw) is bytes and 0 < len(raw) <= 16384)
    value = json.loads(raw.decode('utf-8', errors='strict'), object_pairs_hook=reject_duplicates)
    need(canonical(value) == raw)
    return value

def utc_ms(value):
    need(type(value) is str and re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z', value))
    value_dt=dt.datetime.strptime(value, '%Y-%m-%dT%H:%M:%S.%fZ').replace(tzinfo=dt.timezone.utc)
    delta=value_dt-dt.datetime(1970,1,1,tzinfo=dt.timezone.utc)
    return delta.days*86400000+delta.seconds*1000+delta.microseconds//1000

def now_ms():
    return time.time_ns() // 1_000_000

def utc_text(value):
    return (dt.datetime(1970,1,1,tzinfo=dt.timezone.utc)+dt.timedelta(milliseconds=value)).isoformat(timespec='milliseconds').replace('+00:00','Z')

def approval_pair(owner, review, owner_sha):
    owner_flags = ('readOnlyAuthorized','noFork','noWallet','noTransactions','noPaidServices')
    need(own(owner, ('schemaVersion','profile','approvedAtUtc','approvedStartUtc','approvedEndUtc','scopeManifestSHA256','sourceMessageId','maximumOriginAttempts','retryAllowed',*owner_flags)))
    need(type(owner['schemaVersion']) is int and owner['schemaVersion'] == 1 and owner['profile'] == 'aero_first_cross_pool_fresh_owner_approval_v1' and owner['scopeManifestSHA256'] == SCOPE and owner['maximumOriginAttempts'] == 63 and owner['retryAllowed'] is False and all(owner[k] is True for k in owner_flags))
    need(type(owner['sourceMessageId']) is str and re.fullmatch('[A-Za-z0-9_-]{8,200}', owner['sourceMessageId']))
    approved = utc_ms(owner['approvedAtUtc'])
    start, end = utc_ms(owner['approvedStartUtc']), utc_ms(owner['approvedEndUtc'])
    need(utc_ms('2027-01-01T03:25:42.045Z') < approved <= start < end <= start+180000)
    review_flags = ('readOnlyAuthorized','sourceSanctionVerified','managedEnvironmentAliasesVerified','caMetadataAndPinVerified','noTLSBypassVerified','nodeBinaryVerified','independentReviewComplete')
    need(own(review, ('schemaVersion','profile','reviewedAtUtc','approvedStartUtc','approvedEndUtc','scopeManifestSHA256','ownerApprovalReceiptSHA256','maximumOriginAttempts','nodePin','publicCAPin','draftSourcePins',*review_flags)))
    need(type(review['schemaVersion']) is int and review['schemaVersion'] == 1 and review['profile'] == 'aero_first_cross_pool_platform_review_v1' and review['scopeManifestSHA256'] == SCOPE and review['ownerApprovalReceiptSHA256'] == owner_sha and review['maximumOriginAttempts'] == 63 and all(review[k] is True for k in review_flags))
    need(review['approvedStartUtc'] == owner['approvedStartUtc'] and review['approvedEndUtc'] == owner['approvedEndUtc'] and approved <= utc_ms(review['reviewedAtUtc']) <= start)
    need(own(review['nodePin'],NODE) and all(type(review['nodePin'][k]) is type(v) and review['nodePin'][k]==v for k,v in NODE.items()) and own(review['publicCAPin'],CA) and all(type(review['publicCAPin'][k]) is type(v) and review['publicCAPin'][k]==v for k,v in CA.items()) and own(review['draftSourcePins'], SOURCE_FILES) and all(is_digest(x) for x in review['draftSourcePins'].values()))
    need(review['draftSourcePins']['scopePlan'] == PLAN and review['draftSourcePins']['responseDecoder'] == RESPONSE)
    return start, end

def replace_exact(raw, a, b):
    rows = raw.split(b'\n')
    need(rows.count(a) == 1)
    return b'\n'.join(b if r == a else r for r in rows)

def enabled_sources(disabled, private_sha, review_sha):
    need(own(disabled, SOURCE_FILES) and all(type(v) is bytes for v in disabled.values()) and is_digest(private_sha) and is_digest(review_sha))
    c = replace_exact(disabled['context'], b'export const ACTUAL_CONTEXT_ENABLED=false;', b'export const ACTUAL_CONTEXT_ENABLED=true;')
    c = replace_exact(c,b'export const APPROVED_PRIVATE_MANIFEST_SHA256=null;', f"export const APPROVED_PRIVATE_MANIFEST_SHA256='{private_sha}';".encode())
    c = replace_exact(c,b'export const APPROVED_PLATFORM_REVIEW_SHA256=null;', f"export const APPROVED_PLATFORM_REVIEW_SHA256='{review_sha}';".encode())
    l = replace_exact(disabled['launcher'], b'export const ACTUAL_LAUNCHER_ENABLED=false;', b'export const ACTUAL_LAUNCHER_ENABLED=true;')
    w = replace_exact(disabled['wireRunner'], b'export const ACTUAL_WIRE_RUNNER_ENABLED=false;', b'export const ACTUAL_WIRE_RUNNER_ENABLED=true;')
    return {**disabled,'context':c,'launcher':l,'wireRunner':w}

def release_matches(r, held, held_sha, enabled_pins, at):
    keys = ('schemaVersion','profile','heldRecordSHA256','privateManifestSHA256','ownerApprovalReceiptSHA256','platformReviewSHA256','scopeManifestSHA256','authorizedStartUtc','authorizedEndUtc','holderPid','holderStartTicks','reviewedAtUtc','independentReviewComplete','enabledSourcePins')
    need(own(r,keys) and type(r['schemaVersion']) is int and r['schemaVersion'] == 1 and r['profile'] == 'aero_first_cross_pool_held_release_v1' and r['heldRecordSHA256'] == held_sha and r['independentReviewComplete'] is True)
    for k in ('privateManifestSHA256','ownerApprovalReceiptSHA256','platformReviewSHA256','scopeManifestSHA256','authorizedStartUtc','authorizedEndUtc','holderPid','holderStartTicks'):
        need(r[k] == held[k] and type(r[k]) is type(held[k]))
    need(held['scopeManifestSHA256'] == SCOPE and r['enabledSourcePins'] == enabled_pins and own(r['enabledSourcePins'],SOURCE_FILES) and all(is_digest(v) for v in enabled_pins.values()))
    need(utc_ms(held['capturedAtUtc']) <= utc_ms(r['reviewedAtUtc']) <= at < utc_ms(held['authorizedEndUtc']))
    return True

def restoration_decision(current, disabled, enabled):
    """Pure decision; never turn unknown source bytes into a write."""
    need(type(current) is bytes and type(disabled) is bytes and type(enabled) is bytes)
    if current == disabled:
        return 'already_disabled'
    if current == enabled and enabled != disabled:
        return 'restore_reviewed_enabled'
    return 'preserve_unknown'


def _actual_gate():
    need(HELD_CONTEXT_ENABLED is True and is_digest(APPROVED_OWNER_RECEIPT_SHA256) and is_digest(APPROVED_PLATFORM_REVIEW_SHA256) and APPROVED_OWNER_RECEIPT_SHA256 != PRIOR_OWNER and APPROVED_PLATFORM_REVIEW_SHA256 != PRIOR_REVIEW)

def _bounded(path, cap, uid, modes, dir_fd=None):
    _actual_gate()
    fd = os.open(path, os.O_RDONLY|os.O_NOFOLLOW, dir_fd=dir_fd)
    try:
        a = os.fstat(fd)
        need(stat.S_ISREG(a.st_mode) and a.st_uid == uid and stat.S_IMODE(a.st_mode) in modes and a.st_nlink == 1 and 0 < a.st_size <= cap)
        data = bytearray()
        while len(data) <= cap:
            chunk = os.read(fd, min(65536,cap+1-len(data)))
            if not chunk:
                break
            data.extend(chunk)
            if len(data)>cap:
                break
        z = os.fstat(fd)
        need(len(data) == a.st_size == z.st_size and (a.st_dev,a.st_ino,a.st_mtime_ns,a.st_ctime_ns)==(z.st_dev,z.st_ino,z.st_mtime_ns,z.st_ctime_ns))
        return bytes(data)
    finally:
        os.close(fd)

def _exclusive(fd, name, raw):
    _actual_gate()
    x = os.open(name, os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW, 0o600, dir_fd=fd)
    try:
        need(stat.S_IMODE(os.fstat(x).st_mode) == 0o600)
        with os.fdopen(x,'wb',closefd=False) as f:
            f.write(raw); f.flush(); os.fsync(f.fileno())
    finally:
        os.close(x)
    os.fsync(fd)

def _source_bytes(root):
    _actual_gate()
    return {k:_bounded(root/'monitor'/name,1024*1024,os.getuid(),(0o644,0o600)) for k,name in SOURCE_FILES.items()}

def _node_binary():
    _actual_gate()
    path = shutil.which('node')
    need(path is not None)
    p = Path(path).resolve(strict=True)
    fd=os.open(str(p),os.O_RDONLY|os.O_NOFOLLOW)
    try:
        a=os.fstat(fd);need(stat.S_ISREG(a.st_mode) and not (stat.S_IMODE(a.st_mode)&0o022) and a.st_size==NODE['bytes'])
        h=hashlib.sha256();count=0
        while True:
            chunk=os.read(fd,1024*1024)
            if not chunk: break
            count+=len(chunk);need(count<=NODE['bytes']);h.update(chunk)
        z=os.fstat(fd);need(count==NODE['bytes'] and h.hexdigest()==NODE['sha256'] and (a.st_dev,a.st_ino,a.st_size,a.st_ctime_ns)==(z.st_dev,z.st_ino,z.st_size,z.st_ctime_ns))
        return str(p)
    finally: os.close(fd)

def _private_capabilities(root):
    _actual_gate()
    # Called only from gated holder, never on import or fixture path.
    e={k:os.environ.get(k) for k in ALIASES}
    need(all(type(v) is str and v for v in e.values()) and e['HTTPS_PROXY']==e['https_proxy'] and e['NODE_USE_ENV_PROXY']=='1' and e['NODE_EXTRA_CA_CERTS']==e['CODEX_PROXY_CERT']==e['SSL_CERT_FILE'])
    need('NODE_OPTIONS' not in os.environ and 'NODE_TLS_REJECT_UNAUTHORIZED' not in os.environ)
    proxy=e['HTTPS_PROXY']; m=re.fullmatch(r'https?://[A-Za-z0-9.-]+:([1-9][0-9]{0,4})',proxy)
    need(m is not None and int(m[1])<=65535 and len(proxy)<=512)
    u=urlsplit(proxy);need(u.username is None and u.password is None and not u.path and not u.query and not u.fragment)
    ca=Path(e['NODE_EXTRA_CA_CERTS']);need(ca.is_absolute() and e['NODE_EXTRA_CA_CERTS']==str(ca) and str(ca.resolve(strict=True))==str(ca) and len(str(ca))<=512)
    cb=_bounded(ca,CA['bytes'],CA['uid'],(CA['mode'],));need(len(cb)==CA['bytes'] and digest(cb)==CA['sha256'])
    need(re.fullmatch(rb'-----BEGIN CERTIFICATE-----\r?\n[A-Za-z0-9+/=\r\n]+-----END CERTIFICATE-----\r?\n?',cb) is not None and b'PRIVATE KEY' not in cb)
    envfile=root.parent/'flash-loan-review'/'.env';need(envfile.resolve(strict=True)==envfile)
    raw=_bounded(envfile,65536,os.getuid(),(0o600,)).decode('utf-8','strict')
    rows=[x for x in re.split(r'\r?\n',raw) if re.match(r'^\s*(?:export\s+)?BASE_RPC_URL\s*=',x)]
    need(len(rows)==1 and rows[0].startswith('BASE_RPC_URL='))
    endpoint=rows[0][len('BASE_RPC_URL='):];need(re.fullmatch(r'https://base-mainnet\.g\.alchemy\.com/v2/[A-Za-z0-9_-]{8,128}',endpoint) is not None)
    return e, endpoint, str(ca), _node_binary()

def _start_ticks():
    _actual_gate()
    text=Path('/proc/self/stat').read_text(encoding='utf-8');parts=text[text.rfind(') ')+2:].split();need(len(parts)>19 and re.fullmatch(r'\d+',parts[19]))
    return parts[19]

def _no_attempt(root):
    _actual_gate()
    evidence=root/'docs'/'evidence'
    names=('base-2026-12-31-market-read-exclusive.lock',PREFIX+'.permanent-attempt.lock',PREFIX+'-actual-origins.jsonl',PREFIX+'-actual-journal.jsonl',PREFIX+'-actual-result.json')
    need(not any(os.path.lexists(evidence/n) for n in names))

def _read_source_entry(dir_fd, name):
    _actual_gate()
    need(name in [SOURCE_FILES[k] for k in ('context','launcher','wireRunner')])
    fd=os.open(name,os.O_RDONLY|os.O_NOFOLLOW,dir_fd=dir_fd)
    try:
        a=os.fstat(fd);need(stat.S_ISREG(a.st_mode) and a.st_uid==os.getuid() and a.st_nlink==1 and stat.S_IMODE(a.st_mode) in (0o600,0o644) and 0<a.st_size<=1024*1024)
        raw=bytearray()
        while len(raw)<=1024*1024:
            chunk=os.read(fd,min(65536,1024*1024+1-len(raw)))
            if not chunk: break
            raw.extend(chunk)
        z=os.fstat(fd)
        need(len(raw)==a.st_size==z.st_size and (a.st_dev,a.st_ino,a.st_mtime_ns,a.st_ctime_ns)==(z.st_dev,z.st_ino,z.st_mtime_ns,z.st_ctime_ns))
        current=os.stat(name,dir_fd=dir_fd,follow_symlinks=False)
        need((current.st_dev,current.st_ino,current.st_size,current.st_mtime_ns,current.st_ctime_ns)==(z.st_dev,z.st_ino,z.st_size,z.st_mtime_ns,z.st_ctime_ns))
        return bytes(raw),z
    finally: os.close(fd)

def _restore_reviewed_sources(root, disabled, enabled):
    _actual_gate()
    need(own(disabled,SOURCE_FILES) and own(enabled,SOURCE_FILES))
    monitor=root/'monitor';need(monitor.resolve(strict=True)==monitor)
    directory=os.open(str(monitor),os.O_RDONLY|os.O_DIRECTORY|os.O_NOFOLLOW)
    clean=True
    try:
        for key in ('context','launcher','wireRunner'):
            # Even if one source drifted, restore other *exact* reviewed files;
            # never delete/replace a file with unknown bytes.
            temp=None;temp_identity=None
            try:
                name=SOURCE_FILES[key];current,original_stat=_read_source_entry(directory,name)
                choice=restoration_decision(current,disabled[key],enabled[key])
                if choice=='already_disabled': continue
                if choice=='preserve_unknown': clean=False;continue
                temp='.aero-held-restore-'+secrets.token_hex(16)
                tfd=os.open(temp,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600,dir_fd=directory)
                try:
                    tstat=os.fstat(tfd);temp_identity=(tstat.st_dev,tstat.st_ino)
                    os.fchmod(tfd,stat.S_IMODE(original_stat.st_mode))
                    with os.fdopen(tfd,'wb',closefd=False) as f:
                        f.write(disabled[key]);f.flush();os.fsync(f.fileno())
                finally: os.close(tfd)
                # Last exact byte and inode/time check. Linux rename is atomic;
                # no CAS against simultaneous unrelated writers is available.
                fresh,new_stat=_read_source_entry(directory,name)
                need(fresh==enabled[key] and (new_stat.st_dev,new_stat.st_ino,new_stat.st_ctime_ns,new_stat.st_mode)==(original_stat.st_dev,original_stat.st_ino,original_stat.st_ctime_ns,original_stat.st_mode))
                tstat=os.stat(temp,dir_fd=directory,follow_symlinks=False)
                need((tstat.st_dev,tstat.st_ino)==temp_identity and stat.S_ISREG(tstat.st_mode))
                os.replace(temp,name,src_dir_fd=directory,dst_dir_fd=directory);temp=None
                os.fsync(directory)
                restored,restored_stat=_read_source_entry(directory,name)
                need(restored==disabled[key] and stat.S_IMODE(restored_stat.st_mode)==stat.S_IMODE(original_stat.st_mode))
            except Exception:
                clean=False
            finally:
                if temp is not None and temp_identity is not None:
                    try:
                        tstat=os.stat(temp,dir_fd=directory,follow_symlinks=False)
                        if (tstat.st_dev,tstat.st_ino)==temp_identity:
                            os.unlink(temp,dir_fd=directory);os.fsync(directory)
                    except Exception:
                        clean=False
        need(clean)
    finally:os.close(directory)

def group_cleanup_decision(leader_exited, group_absent, owned_session):
    """Pure decision: never infer group absence from exit of its leader."""
    need(all(type(x) is bool for x in (leader_exited,group_absent,owned_session)))
    if leader_exited:
        return 'clear' if group_absent else 'withhold'
    return 'terminate_owned' if owned_session and not group_absent else 'withhold'

def _group_absent(pid):
    _actual_gate()
    need(type(pid) is int and pid>0)
    # Only ESRCH establishes absence. EPERM/other failure withholds restore.
    try:
        os.killpg(pid,0)
        return False
    except ProcessLookupError:
        return True

def _terminate_owned_child(child):
    _actual_gate()
    if child is None:return
    pid=child.pid;need(type(pid) is int and pid>0)
    if child.poll() is not None:
        # Launcher exit does NOT establish absence of its runner process.
        # Do not kill a group after its leader exited (ownership/reuse unknown).
        need(group_cleanup_decision(True,_group_absent(pid),False)=='clear')
        return
    # PID remains unreaped while child.poll() is None. Kill only the new
    # session/process group owned by this exact child. Unknown group => refuse.
    try:
        owned=os.getsid(pid)==pid and os.getpgid(pid)==pid
        need(group_cleanup_decision(False,False,owned)=='terminate_owned')
        os.killpg(pid,signal.SIGKILL)
    except ProcessLookupError:
        pass
    child.wait(timeout=2)
    need(child.poll() is not None and group_cleanup_decision(True,_group_absent(pid),False)=='clear')

def _raise_held_interrupt(_signum,_frame):
    raise HolderInterrupted()

def hold(directory):
    _actual_gate()
    previous=signal.signal(signal.SIGTERM,_raise_held_interrupt)
    try:return _hold_impl(directory)
    finally:signal.signal(signal.SIGTERM,previous)

def _hold_impl(directory):
    _actual_gate()
    need(sys.platform == 'linux' and type(directory) is str and re.fullmatch(r'/tmp/aero-first-cross-pool-actual-[A-Za-z0-9_-]{6,64}',directory) is not None)
    root=Path(__file__).resolve(strict=True).parents[1];p=Path(directory)
    need(str(p.resolve(strict=True))==directory)
    fd=os.open(directory,os.O_RDONLY|os.O_DIRECTORY|os.O_NOFOLLOW)
    child=None;disabled=None;enabled=None;status=None
    try:
        st=os.fstat(fd);need(stat.S_ISDIR(st.st_mode) and st.st_uid==os.getuid() and stat.S_IMODE(st.st_mode)==0o700)
        owner_raw=_bounded('owner-approval-input.json',16384,os.getuid(),(0o600,),dir_fd=fd)
        need(digest(owner_raw)==APPROVED_OWNER_RECEIPT_SHA256);owner=parse_canonical(owner_raw)
        review_path=root/'docs'/'evidence'/REVIEW_NAME
        review_raw=_bounded(review_path,16384,os.getuid(),(0o600,0o644));need(digest(review_raw)==APPROVED_PLATFORM_REVIEW_SHA256);review=parse_canonical(review_raw)
        start,end=approval_pair(owner,review,APPROVED_OWNER_RECEIPT_SHA256)
        now=now_ms();need(utc_ms(review['reviewedAtUtc'])<=now<end and end-now<=20*60*1000)
        _no_attempt(root);disabled=_source_bytes(root);need({k:digest(v) for k,v in disabled.items()}==review['draftSourcePins'])
        private=_private_capabilities(root);env,endpoint,ca,node=private
        manifest={'schemaVersion':1,'profile':'aero_first_cross_pool_actual_private_context_v1','fixtureOnly':False,'authorizedStartUtc':owner['approvedStartUtc'],'authorizedEndUtc':owner['approvedEndUtc'],'scopeManifestSHA256':SCOPE,'ownerApprovalReceiptSHA256':APPROVED_OWNER_RECEIPT_SHA256,'platformReviewSHA256':APPROVED_PLATFORM_REVIEW_SHA256,'endpointCapabilitySHA256':digest(endpoint.encode()),'proxyCapabilitySHA256':digest(env['HTTPS_PROXY'].encode()),'caPath':ca,'caUid':CA['uid'],'caMode':CA['mode'],'caSHA256':CA['sha256'],'caBytes':CA['bytes'],'nodePin':NODE}
        mb=canonical(manifest);md=digest(mb);enabled=enabled_sources(disabled,md,APPROVED_PLATFORM_REVIEW_SHA256);pins={k:digest(v) for k,v in enabled.items()}
        held={k:manifest[k] for k in ('ownerApprovalReceiptSHA256','platformReviewSHA256','scopeManifestSHA256','authorizedStartUtc','authorizedEndUtc')}
        held.update({'schemaVersion':1,'profile':'aero_first_cross_pool_held_record_v1','privateManifestSHA256':md,'holderPid':os.getpid(),'holderStartTicks':_start_ticks(),'capturedAtUtc':utc_text(now_ms()),'expectedEnabledSourcePins':pins})
        hb=canonical(held);hd=digest(hb)
        _exclusive(fd,'owner-approval.json',owner_raw);_exclusive(fd,'private-launch-manifest.json',mb);_exclusive(fd,'held-record.json',hb)
        print(json.dumps({'holdReady':True,'heldRecordSHA256':hd,'privateManifestSHA256':md},separators=(',',':')),flush=True)
        began_mono=time.monotonic();last=now_ms(); release=None
        while True:
            t=now_ms();need(t>=last and t<end and time.monotonic()-began_mono<1200);last=t
            if release is None:
                try: rr=_bounded('release.json',16384,os.getuid(),(0o600,),dir_fd=fd)
                except FileNotFoundError: rr=None
                if rr is not None:
                    release=parse_canonical(rr);release_matches(release,held,hd,pins,t)
            if release is not None and t>=start:
                break
            time.sleep(0.05)
        # Revalidate exact bytes, held process/context, and private receipts.
        need(_start_ticks()==held['holderStartTicks'] and held['holderPid']==os.getpid())
        need(_bounded('owner-approval.json',16384,os.getuid(),(0o600,),dir_fd=fd)==owner_raw and _bounded('private-launch-manifest.json',16384,os.getuid(),(0o600,),dir_fd=fd)==mb and _bounded('held-record.json',16384,os.getuid(),(0o600,),dir_fd=fd)==hb and _bounded('release.json',16384,os.getuid(),(0o600,),dir_fd=fd)==rr and _bounded(review_path,16384,os.getuid(),(0o600,0o644))==review_raw)
        need(os.stat(directory,follow_symlinks=False).st_ino==st.st_ino and os.stat(directory,follow_symlinks=False).st_dev==st.st_dev)
        need(_source_bytes(root)==enabled and _private_capabilities(root)==private);_no_attempt(root)
        t=now_ms();need(start<=t<end and t>=last); release_matches(release,held,hd,pins,t)
        # Exact once-only call. No shell/redirect/retry. Child receives only
        # six managed aliases; its own launcher independently selects four.
        _exclusive(fd,'holder-invocation.lock',canonical({'schemaVersion':1,'heldRecordSHA256':hd,'privateManifestSHA256':md,'releaseSHA256':digest(rr),'invokedAtUtc':utc_text(t)}))
        launch_t=now_ms();need(start<=launch_t<end and launch_t>=t)
        remaining=end-launch_t
        try:
            child=subprocess.Popen([node,str(root/'monitor'/SOURCE_FILES['launcher']),'--run',str(p/'private-launch-manifest.json'),md], cwd=str(root), env=env, shell=False, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,start_new_session=True)
            try:
                status=child.wait(timeout=remaining/1000)
            except subprocess.TimeoutExpired:
                _terminate_owned_child(child)
                status=124
        except BaseException:
            raise
    finally:
        # Repeated SIGINT/SIGTERM should not interrupt this bounded cleanup.
        # SIGKILL or interruption during Popen before assignment still needs
        # the independent root supervisor/restoration contract.
        old_int=signal.signal(signal.SIGINT,signal.SIG_IGN)
        old_term=signal.signal(signal.SIGTERM,signal.SIG_IGN)
        try:
            _terminate_owned_child(child)
            if disabled is not None and enabled is not None:
                _restore_reviewed_sources(root,disabled,enabled)
        finally:
            try:os.close(fd)
            finally:
                signal.signal(signal.SIGINT,old_int)
                signal.signal(signal.SIGTERM,old_term)
    print(json.dumps({'holderFinished':True,'launcherExitStatus':status if status in (0,1,124) else None,'retryAllowed':False},separators=(',',':')),flush=True)
    return 0 if status==0 else 1

def main():
    try:
        _actual_gate()  # before even examining actual CLI path
        need(len(sys.argv)==3 and sys.argv[1]=='--hold')
        return hold(sys.argv[2])
    except (Exception,HolderInterrupted,KeyboardInterrupt):
        print('aero_first_cross_pool_held_context_not_admitted_or_failed',file=sys.stderr)
        return 1

if __name__=='__main__':
    sys.exit(main())
