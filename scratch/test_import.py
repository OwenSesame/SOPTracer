import sys
sys.path.insert(0, 'analytics')
try:
    import main
    print("SUCCESS: main.py imported without errors!")
except Exception as e:
    import traceback
    traceback.print_exc()

