import { describe, expect, it } from 'vitest';
import { readSms, type Payment, type Reading, type Upcoming } from '../src/sms/parse.ts';

// Invented messages in the formats Indian banks use. No real accounts, people or references.
const now = Date.parse('2026-12-24T12:00:00Z'); // 5:30 pm in India
const read = (text: string, extra = {}): Reading => readSms(text, { now, tz: 'Asia/Kolkata', ...extra });
const paid = (text: string, extra = {}) => read(text, extra) as Payment;

describe('payments', () => {
  it.each([
    ['HDFC UPI', 'Sent Rs.240.00\nFrom HDFC Bank A/C *1234\nTo BLINKIT\nOn 24/12/26\nRef 700000000001\nNot You?\nCall 18000000000/SMS BLOCK UPI to 7300000000', 24000, 'Blinkit', 'groceries', '1234', 'upi'],
    ['HDFC card', 'Spent Rs.1,299 On HDFC Bank Card 4321 At AMAZON PAY INDIA On 2026-12-23:19:42:10.Not You? To Block+Reissue Call 18000000000/SMS BLOCK CC 4321 to 7300000000', 129900, 'Amazon', 'shopping', '4321', 'card'],
    ['ICICI UPI', 'ICICI Bank Acct XX123 debited for Rs 110.00 on 22-Dec-26; CORNER CAFE credited. UPI:700000000002. Call 18000000 for dispute. SMS BLOCK 123 to 9200000000', 11000, 'Corner Cafe', 'eating_out', '123', 'upi'],
    ['ICICI card', 'INR 1,499.00 spent using ICICI Bank Card XX5678 on 23-Dec-26 on SWIGGY. Avl Limit: INR 1,85,000.00. If not you, call 1800 0000/SMS BLOCK 5678 to 9200000000.', 149900, 'Swiggy', 'food_order', '5678', 'card'],
    ['SBI UPI', 'Dear UPI user A/C X1234 debited by 350.0 on date 24Dec26 trf to ZOMATO Refno 700000000003. If not u? call 1800000000. -SBI', 35000, 'Zomato', 'food_order', '1234', 'upi'],
    ['SBI Card with decorative letters', 'Rs.90.00 𝗌𝗉𝖾𝗇𝗍 𝗈𝗇 𝗒𝗈𝗎𝗋 𝖲𝖡𝖨 𝖢𝗋𝖾𝖽𝗂𝗍 𝖢𝖺𝗋𝖽 𝖾𝗇𝖽𝗂𝗇𝗀 7788 at UBER INDIA on 22/12/26. 𝖳𝗋𝗑𝗇. 𝗇𝗈𝗍 𝖽𝗈𝗇𝖾 𝖻𝗒 𝗒𝗈𝗎?', 9000, 'Uber', 'transport', '7788', 'card'],
    ['Axis UPI', 'INR 250.00 debited\nA/c no. XX2468\n24-12-26, 09:41:12\nUPI/P2M/700000000004/ZEPTO\nNot you? SMS BLOCKUPI Cust ID to 919900000000\nAxis Bank', 25000, 'Zepto', 'groceries', '2468', 'upi'],
    ['Axis card', 'Spent INR 899\nAxis Bank Card no. XX1357\n23-12-26 20:11:45 IST\nMYNTRA\nAvl Limit: INR 145000\nNot you? SMS BLOCK 1357 to 919900000000', 89900, 'Myntra', 'shopping', '1357', 'card'],
    ['IndusInd card', 'INR 1,250.00 spent on IndusInd Card XX9753 on 23-12-2026 07:21:45 pm at INSTAMART. Avl Lmt: INR 48,750.00. To dispute, call 18600000000/SMS BLOCK 9753 to 5600000', 125000, 'Instamart', 'groceries', '9753', 'card'],
    ['IndusInd UPI', 'A/c *XX8642 debited by Rs 300.00 towards rapido.rides@icici. RRN: 700000000005. Not You? call 18600000000- IndusInd Bank.', 30000, 'Rapido', 'transport', '8642', 'upi'],
  ])('%s', (_, text, amount, merchant, category, account, instrument) => {
    expect(paid(text)).toMatchObject({ type: 'payment', direction: 'out', amount, currency: 'INR', merchant, category, nature: 'spend', account, instrument });
  });

  it('uses the bank’s own date and time', () => {
    expect(new Date(paid('Spent INR 899\nAxis Bank Card no. XX1357\n23-12-26 20:11:45 IST\nMYNTRA\nAvl Limit: INR 145000').at).toISOString()).toBe('2026-12-23T14:41:00.000Z');
    expect(new Date(paid('INR 500.00 spent on IndusInd Card XX9753 on 23-12-2026 07:21:45 pm at UBER. Avl Lmt: INR 1.00').at).toISOString()).toBe('2026-12-23T13:51:00.000Z');
  });
  it('keeps a foreign spend in its own currency', () => {
    expect(paid('USD 11.80 spent using ICICI Bank Card XX5678 on 20-Dec-26 on GITHUB. Avl Limit: INR 1,79,899.53.')).toMatchObject({ amount: 1180, currency: 'USD', category: 'subscriptions' });
  });
  it('reads cash withdrawals', () => {
    expect(paid('ICICI Bank Acc XX921 debited Rs. 5,000.00 on 20-Dec-26 NFS*CASH WDL*. Avb Bal Rs. 3,943.84.')).toMatchObject({ nature: 'cash', instrument: 'atm', amount: 500000 });
  });
  it('hides a phone number used as a UPI address', () => {
    expect(paid('A/c *XX8642 debited by Rs 300.00 towards 9800000123@ybl. RRN: 700000000006.')).toMatchObject({ merchant: 'Phone ending 0123', category: 'people' });
  });
});

describe('money that is not spending', () => {
  it('treats a SIP as investing', () => {
    expect(paid('UPDATE: INR 5,000.00 debited from HDFC Bank XX1234 on 05-DEC-26. Info: ACH D- INDIAN CLEARING CORP-0000.')).toMatchObject({ nature: 'investment', instrument: 'autopay' });
  });
  it('does not count paying a card bill, on either side', () => {
    expect(paid('Sent Rs.12000.00 From HDFC Bank A/C *1234 To CRED Club On 03/12/26 Ref 700000000007')).toMatchObject({ nature: 'card_payment' });
    expect(paid('Payment of Rs 12,000.00 has been received on your ICICI Bank Credit Card XX5678 through Bharat Bill Payment System on 03-DEC-26.')).toMatchObject({ direction: 'in', nature: 'card_payment' });
  });
  it('counts CRED used to pay a shop as spending', () => {
    expect(paid('A transaction of Rs. 640 was made using your HDFC Bank Credit Card at credpay.redbus@axis via UPI 000000000000 on 16/12/26 at 21:37.')).toMatchObject({ nature: 'spend', category: 'travel' });
  });
  it('spots a transfer between own accounts', () => {
    const text = 'ICICI Bank Acct XX123 debited with Rs 5000 on 15-Dec-26 & Acct XX456 credited.IMPS:AB0000000000.';
    expect(paid(text).nature).toBe('spend');
    expect(paid(text, { ownAccounts: ['456'] }).nature).toBe('own_transfer');
  });
  it('reads refunds and reversals', () => {
    expect(paid('Dear Customer, refund of INR 250 from Swiggy Limited has been credited to your IndusInd Bank Credit Card XX9753 on 11-Dec-26')).toMatchObject({ direction: 'in', nature: 'refund', merchant: 'Swiggy', category: 'food_order' });
    expect(paid('Transaction Reversed!On HDFC Bank CREDIT Card xx4321 Amt: Rs.862.16 By AMAZON 000 On 2026-12-21:05:20:26')).toMatchObject({ direction: 'in', nature: 'refund', amount: 86216, merchant: 'Amazon' });
  });
  it('reads money coming in', () => {
    expect(paid('Update! INR 85,000.00 deposited in HDFC Bank A/c XX1234 on 30-NOV-26 for NEFT Cr-XXXX0000-ACME-PERSON.Avl bal INR 1,20,000.00.')).toMatchObject({ direction: 'in', nature: 'income', amount: 8500000 });
  });
});

describe('payments still to come', () => {
  it.each([
    ['E-Mandate!\nRs.649.00 will be deducted on 28/12/26, 00:00:00\nFor NETFLIX mandate\nUMN 0000@ybl\nMaintain Balance\n-HDFC Bank', { kind: 'autopay', title: 'Netflix', amount: 64900, dueOn: '2026-12-28' }],
    ['Your account will be debited with Rs 199.00 on 02-Jan-27 towards Spotify India for AutoPay MERCHANTMANDATE, RRN 700000000008-ICICI Bank.', { kind: 'autopay', title: 'Spotify', dueOn: '2027-01-02' }],
    ['Payment of INR 12450 on HDFC Bank Credit Card xx4321 is due on 05-01-27. Min due: INR 620. Ignore if paid', { kind: 'card_bill', title: 'HDFC card bill', amount: 1245000, dueOn: '2027-01-05' }],
    ['Your SBI Card ending 7788 statement is generated. Total Amt Due: Rs 8,240.00; Min Amt Due: Rs 420.00; Payment due date: 05-JAN-2027.', { kind: 'card_bill', title: 'SBI card bill', amount: 824000, dueOn: '2027-01-05' }],
    ['Airtel Postpaid Fetch and Pay bill of INR 293.82 due on 28-12-26. Pay on https://example.invalid/pay - Axis Bank', { kind: 'bill', title: 'Airtel Postpaid bill', amount: 29382, dueOn: '2026-12-28' }],
  ])('%s', (text, expected) => expect(read(text) as Upcoming).toMatchObject({ type: 'upcoming', ...expected }));
});

describe('messages it must ignore', () => {
  it.each([
    ['code', '482913 is your OTP for INR 478.00 at EXAMPLE STORE on HDFC Bank Card XX4321. Do not share it with anyone.'],
    ['code', 'OTP 482913 to confirm Rs. 5000 debited from your Kotak Bank a/c XX1111. Do not share it.'],
    ['code', 'Your One-Time Password for INR 213.50 at X CORP is 482913. Valid for 10 mins for Card ending 1111.'],
    ['offer', 'Convert Rs.3619 spent on your HDFC Bank Credit Card ending xx4321 to SmartEMI: https://example.invalid/a T&C'],
    ['offer', 'Get a Personal Loan up to Rs 10 lakh credited to your Savings Account through your ICICI Bank Credit Card.'],
    ['request', 'EXAMPLE STORE has requested Rs 500 from you on UPI. Approve in your bank app.'],
    ['not_done', 'Your transaction of Rs 500.00 on SBI Debit Card 0000 at EXAMPLE was declined.'],
    ['notice', 'ICICI BANK NEFT Transaction with reference number IN00 for Rs. 22050.00 has been credited to the beneficiary account on 01-12-2026'],
    ['balance', 'Your A/C 2134***12345 has Avl BAL of INR 1,234.56 as on 05/12/26 04:10 AM. - IndusInd Bank'],
    ['not_money', 'Your order has shipped and will arrive tomorrow.'],
  ])('%s: %s', (why, text) => expect(read(text)).toEqual({ type: 'ignored', why }));
});
