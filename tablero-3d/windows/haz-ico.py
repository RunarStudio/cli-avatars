# Empaqueta un PNG en un .ico (el formato admite PNG desde Windows Vista). Sin dependencias.
import struct, sys
png = open(sys.argv[1], 'rb').read()
if png[:8] != b'\x89PNG\r\n\x1a\n':
    raise SystemExit('no es un PNG')
w = struct.unpack('>I', png[16:20])[0]
h = struct.unpack('>I', png[20:24])[0]
open(sys.argv[2], 'wb').write(
    struct.pack('<HHH', 0, 1, 1)
    + struct.pack('<BBBBHHII', w if w < 256 else 0, h if h < 256 else 0, 0, 0, 1, 32, len(png), 22)
    + png
)
