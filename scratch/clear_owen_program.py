from pymongo import MongoClient

client = MongoClient('mongodb://127.0.0.1:27017/')
db = client['soptracer']
res = db.alumnis.update_one({'username': 'owen'}, {'$set': {'programTaken': ''}})
print('Cleared Owen programTaken:', res.modified_count)
owen = db.alumnis.find_one({'username': 'owen'})
print('Owen programTaken now:', repr(owen.get('programTaken')))

