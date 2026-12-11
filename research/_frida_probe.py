import frida, time
print("frida", frida.__version__)
pid = frida.spawn([r"C:\Windows\SysWOW64\notepad.exe"])
session = frida.attach(pid)
msgs = []
script = session.create_script("send({arch: Process.arch, ptr: Process.pointerSize, base: Process.getModuleByName('notepad.exe').base.toString()});")
script.on('message', lambda m, d: msgs.append(m))
script.load()
frida.resume(pid)
time.sleep(1.5)
print(msgs)
frida.kill(pid)
