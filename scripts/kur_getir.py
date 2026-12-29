"""TCMB günlük döviz satış kurlarını web/kurlar-satis.json dosyasına yazar (yayın sırasında çalışır)."""
import datetime, json, os, re, sys, time, urllib.request, urllib.error
YAYIN = 'https://env.barbossa.com.tr/kurlar-satis.json'
BASLANGIC = datetime.date(2026, 12, 1)

def al(url):
    r = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 barbossa-env'})
    return urllib.request.urlopen(r, timeout=20).read().decode('utf-8', 'replace')

try:
    kurlar = json.loads(al(YAYIN))
except Exception:
    kurlar = {}
onceki = len(kurlar)
bugun = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=3)).date()
g, hata = BASLANGIC, 0
while g <= bugun:
    k = g.isoformat()
    if g.weekday() < 5 and k not in kurlar:
        try:
            x = al(f'https://www.tcmb.gov.tr/kurlar/{g:%Y%m}/{g:%d%m%Y}.xml')
            d = {}
            for kod in ('EUR', 'USD'):
                m = re.search(rf'CurrencyCode="{kod}".*?<ForexSelling>([\d.]+)</ForexSelling>', x, re.S)
                d[kod] = float(m.group(1))
            kurlar[k] = d
        except urllib.error.HTTPError as e:
            if e.code != 404:  # 404: tatil ya da henüz yayımlanmadı
                hata += 1; print(k, e, file=sys.stderr)
        except Exception as e:
            hata += 1; print(k, e, file=sys.stderr)
        time.sleep(0.2)
    g += datetime.timedelta(days=1)
json.dump(dict(sorted(kurlar.items())), open('web/kurlar-satis.json', 'w'))
print(len(kurlar), 'gün; hata', hata, '; son', list(sorted(kurlar.items()))[-2:])
if not kurlar:
    sys.exit('Hiç kur alınamadı')
if os.environ.get('GITHUB_OUTPUT'):
    print(f'yeni={int(len(kurlar) > onceki)}', file=open(os.environ['GITHUB_OUTPUT'], 'a'))
