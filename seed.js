// Starter curriculum + questions. Loaded only the first time (empty database).
exports.topics = [
  ['Fundamentals', [['var','Variables and data types'],['io','Input and output'],['arith','Arithmetic operators'],['mod','Modulus'],['conv','Type conversion']]],
  ['Conditions', [['if','If statements'],['ifelse','If-else statements'],['nested','Nested conditions'],['switch','Switch statements'],['logic','Logical operators']]],
  ['Loops', [['for','For loops'],['while','While loops'],['dowhile','Do-while loops'],['nestedloop','Nested loops']]],
  ['Future topics', [['arrays','Arrays'],['strings','Strings'],['functions','Functions'],['pointers','Pointers'],['recursion','Recursion'],['vectors','Vectors']]]
];
const q = (title, level, statement, si, so, topics, tests) => ({ title, level, statement, si, so, topics, tests });
exports.problems = [
  q('Sum of two numbers','easy','Read two integers and print their sum.','3 4','7',['var','io','arith'],[['3 4','7'],['-5 10','5'],['0 0','0']]),
  q('Remainder','easy','Read integers a and b (b > 0). Print the remainder of a divided by b.','17 5','2',['io','mod'],[['17 5','2'],['10 3','1'],['8 4','0']]),
  q('Rectangle','easy','Read the width and height (integers). Print the area and the perimeter separated by a space.','3 5','15 16',['io','arith'],[['3 5','15 16'],['1 1','1 4'],['10 20','200 60']]),
  q('Even or odd','intermediate','Read an integer n. Print "Even" or "Odd".','4','Even',['io','mod','ifelse'],[['4','Even'],['7','Odd'],['0','Even']]),
  q('Largest of three','intermediate','Read three integers and print the largest.','3 9 4','9',['io','if','logic'],[['3 9 4','9'],['5 5 1','5'],['-1 -2 -3','-1']]),
  q('Leap year','intermediate','Read a year. Print "Yes" if it is a leap year (divisible by 4 and not by 100, or divisible by 400), otherwise "No".','2024','Yes',['io','mod','ifelse','logic'],[['2024','Yes'],['1900','No'],['2000','Yes'],['2023','No']]),
  q('Sum of digits','hard','Read a positive integer n and print the sum of its digits.','123','6',['io','mod','while'],[['123','6'],['9','9'],['1005','6']]),
  q('Factorial','hard','Read n (0 <= n <= 10) and print n!.','5','120',['io','for'],[['5','120'],['0','1'],['10','3628800']]),
  q('Prime check','hard','Read n. Print "Prime" if n is prime, otherwise "Not prime".','7','Prime',['io','for','ifelse','mod'],[['7','Prime'],['1','Not prime'],['15','Not prime'],['97','Prime']]),
  q('Armstrong number','extreme','A number is an Armstrong number if the sum of each digit raised to the power of the number of digits equals the number. Read n and print "Yes" or "No".','153','Yes',['io','mod','while','for','ifelse'],[['153','Yes'],['154','No'],['9474','Yes'],['9','Yes']]),
  q('Second-largest digit','extreme','Read a non-negative integer. Print its second-largest distinct digit, or -1 if there is none.','4975','7',['io','mod','while','if','logic'],[['4975','7'],['1111','-1'],['90','0']]),
  q('Primes in a range','extreme','Read a and b (1 <= a <= b <= 10000). Print how many primes are in [a, b].','10 30','6',['io','for','nestedloop','ifelse','mod'],[['10 30','6'],['1 10','4'],['20 22','0']])
];
