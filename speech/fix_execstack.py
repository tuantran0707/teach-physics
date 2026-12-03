#!/usr/bin/env python3
"""Xóa cờ "executable stack" trong file thư viện ELF (giống `patchelf --clear-execstack`).

glibc mới (Debian 13 / Raspberry Pi OS Trixie) từ chối nạp libvosk.so với lỗi
"cannot enable executable stack as shared object requires: Invalid argument".
Thư viện không thực sự cần stack thực thi, chỉ là cờ PT_GNU_STACK được đặt thừa.

Dùng:  python3 fix_execstack.py <đường dẫn libvosk.so>
"""
import struct
import sys

PT_GNU_STACK = 0x6474E551
PF_X = 0x1


def clear_execstack(path):
    with open(path, "r+b") as f:
        data = bytearray(f.read())
        if data[:4] != b"\x7fELF":
            raise ValueError("không phải file ELF")
        is64 = data[4] == 2
        endian = "<" if data[5] == 1 else ">"
        if is64:
            phoff, = struct.unpack_from(endian + "Q", data, 0x20)
            phentsize, phnum = struct.unpack_from(endian + "HH", data, 0x36)
            flags_offset = 0x04
        else:
            phoff, = struct.unpack_from(endian + "I", data, 0x1C)
            phentsize, phnum = struct.unpack_from(endian + "HH", data, 0x2A)
            flags_offset = 0x18
        for i in range(phnum):
            entry = phoff + i * phentsize
            p_type, = struct.unpack_from(endian + "I", data, entry)
            if p_type != PT_GNU_STACK:
                continue
            flags, = struct.unpack_from(endian + "I", data, entry + flags_offset)
            if not flags & PF_X:
                return "đã sạch"
            struct.pack_into(endian + "I", data, entry + flags_offset, flags & ~PF_X)
            f.seek(0)
            f.write(data)
            return "đã xóa cờ executable stack"
    return "không có PT_GNU_STACK"


if __name__ == "__main__":
    for target in sys.argv[1:]:
        print(f"{target}: {clear_execstack(target)}")
