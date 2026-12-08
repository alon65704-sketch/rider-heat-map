"""Generate a per-device local HTTPS identity. No network or cloud service is used."""
from datetime import datetime, timedelta, timezone
from ipaddress import ip_address
from pathlib import Path
import os
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID

root = Path(__file__).resolve().parents[1]
header = root / "RiderHeat" / "LocalTLS.h"
public = root / "RiderHeat-CA.cer"
if header.exists() or public.exists():
    raise SystemExit("Existing HTTPS identity found. Keep the paired files, or move both before regenerating.")
now = datetime.now(timezone.utc)
issuer = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "RiderHeat Local Demo CA")])
ca = ec.generate_private_key(ec.SECP256R1())
key = ec.generate_private_key(ec.SECP256R1())

def builder(name, pubkey, days):
    return (x509.CertificateBuilder().subject_name(name).issuer_name(issuer)
            .public_key(pubkey).serial_number(x509.random_serial_number())
            .not_valid_before(now - timedelta(days=1)).not_valid_after(now + timedelta(days=days)))

ca_cert = (builder(issuer, ca.public_key(), 730)
           .add_extension(x509.BasicConstraints(ca=True, path_length=0), True)
           .add_extension(x509.KeyUsage(False, False, False, False, False, True, True, False, False), True)
           .add_extension(x509.SubjectKeyIdentifier.from_public_key(ca.public_key()),False)
           .sign(ca, hashes.SHA256()))
server = (builder(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "RiderHeat")]), key.public_key(), 180)
          .add_extension(x509.BasicConstraints(ca=False, path_length=None), True)
          .add_extension(x509.KeyUsage(True,False,False,False,False,False,False,False,False),True)
          .add_extension(x509.SubjectAlternativeName([x509.IPAddress(ip_address("192.168.4.1"))]), False)
          .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]), False)
          .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(ca.public_key()),False)
          .sign(ca, hashes.SHA256()))
cert = server.public_bytes(serialization.Encoding.PEM).decode()
private = key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.TraditionalOpenSSL,
                            serialization.NoEncryption()).decode()
header.write_text('#pragma once\nstatic const char SERVER_CERT[] = R"PEM(' + cert +
                  ')PEM";\nstatic const char SERVER_KEY[] = R"PEM(' + private + ')PEM";\n', encoding="ascii")
os.chmod(header, 0o600)
public.write_bytes(ca_cert.public_bytes(serialization.Encoding.DER))
print("Ready. Transfer only RiderHeat-CA.cer to your phone. Recompile RiderHeat.ino.")
