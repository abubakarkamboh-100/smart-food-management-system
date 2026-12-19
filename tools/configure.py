from pathlib import Path
import secrets
with (Path(__file__).resolve().parents[1]/'.env').open('x') as f:
    for key in ('PG_PASSWORD','SECRET_KEY','DEVICE_KEY'):
        print(key+'='+secrets.token_hex(32),file=f)
    print('PUBLIC_URL=http://localhost:8719',file=f)
