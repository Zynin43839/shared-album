"""What is in the live album right now?"""
import json
import urllib.request

UA = {"user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130"}
req = urllib.request.Request(
    "https://shared-album.shared-album.workers.dev/api/list?e=demo-2027", headers=UA
)
d = json.load(urllib.request.urlopen(req, timeout=30))
items = d.get("items", [])
print("items:", len(items))
for it in sorted(items, key=lambda x: x.get("ts", 0)):
    print(f"  {it['id'][:24]:26} {it['type']:6} {it.get('size', 0)/1024:8.1f} KB  {it.get('guest','')[:22]}")
