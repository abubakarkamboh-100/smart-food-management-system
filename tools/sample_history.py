"""Fictional, deterministic dates for demonstrating the context input form."""
from datetime import date,timedelta
import random,csv
random.seed(39)
with open('datasets/example.csv','w',newline='') as f:
    w=csv.writer(f)
    w.writerow('date city category unit quantity temperature ramadan eid capacity previous_donations'.split())
    for i in range(98):
        d=date(2025,1,1)+timedelta(days=i)
        w.writerow([d,'Demo city','Bakery','pieces',35+i%7+random.randint(-2,2) if i<91 else '',16+i//10,int(60<=i<=88),int(i==89),110,22+i%5])
