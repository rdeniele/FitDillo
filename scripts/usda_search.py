"""Build the offline search supplement from USDA SR Legacy April 2018."""
import csv, io, json, zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
z = zipfile.ZipFile(root / 'tmp/usda-legacy.zip')
def rows(name):
    path = next(x for x in z.namelist() if x.endswith('/'+name+'.csv'))
    return csv.DictReader(io.TextIOWrapper(z.open(path), encoding='utf8'))

known = {r['source'].split('FDC ')[1].split()[0] for r in json.loads((root/'src/features/nutrition/staples.json').read_text(encoding='utf8'))}
db = {r['fdc_id']: [r['description'], {}, []] for r in rows('food') if r['fdc_id'] not in known}
keys = ['1008','1003','1005','1004','1079']
for r in rows('food_nutrient'):
    if r['fdc_id'] in db and r['nutrient_id'] in keys and r['amount']:
        db[r['fdc_id']][1][r['nutrient_id']] = float(r['amount'])
for r in rows('food_portion'):
    if r['fdc_id'] in db and r['amount'] and r['modifier'] and float(r['gram_weight'] or 0)>0:
        db[r['fdc_id']][2].append([r['amount']+' '+r['modifier'],float(r['gram_weight'])])
out = [[id,name,*[nut[k] for k in keys],parts] for id,(name,nut,parts) in db.items() if len(nut)==5 and min(nut.values())>=0]
(root/'assets/usda.json').write_text(json.dumps(out,separators=(',',':')),encoding='utf8')
print(len(out),[r for r in out if r[0]=='171624'])
