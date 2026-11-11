import subprocess

out = subprocess.check_output(['wmic', 'process', 'where', "name like '%python%'", 'get', 'processid,commandline'], text=True)
print(out)
