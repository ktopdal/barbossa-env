#!/usr/bin/env python3
"""Excel'in "App Veri" sayfasından (CSV, ; ayraçlı) başlangıç verisi SQL'i üretir.

Kullanım:  python3 -I scripts/veri_uret.py "App Veri.csv" > supabase/seed.sql
CSV Windows-1254 ya da UTF-8 olabilir.
"""
import csv
import io
import sys


def oku(yol):
    ham = open(yol, 'rb').read()
    for kod in ('utf-8-sig', 'cp1254'):
        try:
            return ham.decode(kod)
        except UnicodeDecodeError:
            pass
    raise SystemExit('CSV kodlaması çözülemedi')


def q(s):
    if s is None:
        return 'null'
    return "'" + str(s).replace("'", "''") + "'"


def sayi(s):
    s = (s or '').strip().replace('EURO', '').replace('EUR', '').replace('TL', '').strip()
    if not s or s == '-':
        return None
    s = s.replace('.', '').replace(',', '.')
    try:
        return float(s)
    except ValueError:
        return None


def main():
    satirlar = list(csv.reader(io.StringIO(oku(sys.argv[1])), delimiter=';'))
    baslik_i = next(i for i, r in enumerate(satirlar) if r and r[0].strip() == 'ID')
    veri = [r + [''] * (17 - len(r)) for r in satirlar[baslik_i + 1:]]

    kalemler = [r for r in veri if r[0].strip().startswith('K')]
    gruplar = []
    for r in kalemler:
        g = r[1].strip()
        if g and g not in gruplar:
            gruplar.append(g)

    o = []
    o.append('-- Otomatik üretildi: scripts/veri_uret.py')
    o.append('begin;')
    for i, g in enumerate(gruplar, 1):
        o.append(f"insert into urun_gruplari (ad, sira) values ({q(g)}, {i}) on conflict (ad) do nothing;")

    o.append("insert into sayfalar (ad, tur, sira) values ('Alyssa 11', 'tekne', 1), ('Genel', 'genel', 0), ('Şablon', 'sablon', 99);")

    for sayfa in ('Alyssa 11', 'Şablon'):
        for sira, r in enumerate(kalemler, 1):
            kod, grup, urun, acik, adet, birim, ted, tkod, fiyat, durum = [x.strip() for x in r[:10]]
            adet_v = sayi(adet)
            kod_fiyat_mi = tkod and all(c in '0123456789,.' for c in tkod) and sayi(fiyat) is not None and adet_v \
                and abs((sayi(tkod) or 0) * adet_v - sayi(fiyat)) < 0.01
            tkod_yaz = '' if kod_fiyat_mi else tkod
            o.append(
                'insert into kalemler (sayfa_id, grup_id, kod, urun, aciklama, adet, birim, tedarikci, tedarikci_kodu, durum, sira) '
                f"select s.id, g.id, {q(kod)}, {q(urun)}, {q(acik)}, {'null' if adet_v is None else adet_v}, {q(birim)}, "
                f"{q(ted)}, {q(tkod_yaz)}, {q(durum if sayfa != 'Şablon' else '')}, {sira} "
                f"from sayfalar s, urun_gruplari g where s.ad = {q(sayfa)} and g.ad = {q(grup)};"
            )
            f = sayi(fiyat)
            if f is not None:
                # Birim fiyat: bir tedarikçinin satırlarında "Kod" sütunu birim fiyatı tutuyor
                bf = None
                kod_sayi = sayi(tkod) if tkod and all(c in '0123456789,.' for c in tkod) else None
                if kod_sayi is not None and adet_v and abs(kod_sayi * adet_v - f) < 0.01:
                    bf = kod_sayi
                elif adet_v:
                    bf = round(f / adet_v, 4)
                o.append(
                    'insert into kalem_fiyatlari (kalem_id, birim_fiyat, fiyat) select k.id, '
                    f"{'null' if bf is None else bf}, {f} from kalemler k join sayfalar s on s.id = k.sayfa_id where s.ad = {q(sayfa)} and k.kod = {q(kod)};"
                )

    # Notlar (AppNotlar) - sadece Alyssa 11
    sira = 0
    for r in veri:
        if r[11].strip():
            sira += 1
            o.append(
                'insert into sayfa_notlari (sayfa_id, kalem, detay, durum_notu, sira) '
                f"select id, {q(r[11].strip())}, {q(r[12].strip())}, {q(r[13].strip())}, {sira} from sayfalar where ad = 'Alyssa 11';"
            )

    # Paketler (AppPaketler): "İLAVE OPSİYONEL ÜRÜNLER" satırından sonrası opsiyonel
    for sayfa in ('Alyssa 11', 'Şablon'):
        opsiyonel = False
        sira = 0
        for r in veri:
            ad, fm = r[15].strip(), r[16].strip()
            if not ad:
                continue
            if 'OPSİYONEL' in ad.upper():
                opsiyonel = True
                continue
            sira += 1
            f = sayi(fm)
            o.append(
                'insert into paketler (sayfa_id, ad, fiyat, fiyat_metin, para_birimi, opsiyonel, sira) '
                f"select id, {q(ad)}, {'null' if f is None else f}, {q(fm)}, 'EUR', {str(opsiyonel).lower()}, {sira} "
                f"from sayfalar where ad = {q(sayfa)};"
            )
    o.append('commit;')
    print('\n'.join(o))


if __name__ == '__main__':
    main()
