const fs = require('fs')
const csv = require('csv-parser')
const path = require('path')
const { Command } = require('commander');

const program = new Command()

const FILE_PATH = path.resolve(__dirname, 'expense.csv')

if(!fs.existsSync(FILE_PATH)) {
    let header = 'ID,Date,Description,Amount\n'
    fs.writeFileSync(FILE_PATH, header)
}


// Add expense
program.command('add')
    .description('add an expense with a description and amount.')
    .option('-d, --description <string>', 'Description of expense')
    .option('-a, --amount <number>', 'Expense amount', (value) => parseFloat(value), 0)
    .action((options) => {
        let maxId = 0;
        fs.createReadStream(FILE_PATH)
            .pipe(csv())
            //Everytime a new row is available run this function
            .on('data', (row) => {
                const id = parseInt(row.ID, 10)
                if(!isNaN(id) && id > maxId) {
                    maxId = id; // If id is greater than maxId then make id the new maxId
                }

            })
            .on('end', () => {

                const nextId = maxId + 1;
                const date = new Date().toLocaleDateString() // Format: "8/23/2025"
                const newDescription = `${options.description}`
                const newAmount = `${options.amount}`

                const newExpense = `${nextId},${date},${newDescription},${newAmount}\n`

                fs.appendFileSync(FILE_PATH, newExpense)
                console.log(newExpense)
                console.log(`Expense added successfully (ID: ${nextId})`)
            })
    })


program.command('delete')
  .description('Delete an expense')
  .option('--id <number>', 'ID # of the expense you want to delete.')
  .action((options) => {
    // Create a fresh array to store all expenses read from the CSV file.
    // We define it inside the action so it resets each time the command runs.
    const expenses = [];

    // Open the CSV file as a readable stream and pipe it through the csv-parser.
    // csv-parser converts each row into an object like { ID: '1', Date: '...', Description: '...', Amount: '...' }
    fs.createReadStream(FILE_PATH)
      .pipe(csv())
      .on('data', (data) => {
        // For every row parsed, push the row object into the expenses array.
        expenses.push(data);
      })
      .on('end', () => {
        // Once the file has been fully read and parsed, find the index of the expense with the matching ID.
        // options.id comes from the CLI argument, e.g. --id 2
        const expenseIndex = expenses.findIndex(e => e.ID == options.id);

        // If no matching ID is found, exit early with a message.
        if (expenseIndex === -1) {
          console.log('Expense ID does not exist.');
          return;
        }

        // Remove the matching expense object from the array.
        expenses.splice(expenseIndex, 1);

        // Prepare the string that will be written back to the CSV file.
        let csvString;

        if (expenses.length === 0) {
          // If all expenses have been deleted, just write the header row back.
          csvString = 'ID,Date,Description,Amount\n';
        } else {
          // Otherwise, rebuild the CSV file content:
          // 1. Get the header names from the keys of the first expense object.
          const headers = Object.keys(expenses[0]).join(',');
          // 2. Map each expense object into a comma-separated string of its values.
          const rows = expenses.map(obj => Object.values(obj).join(','));
          // 3. Combine the header and rows into one string separated by newlines.
          // Add a final newline at the end for cleanliness.
          csvString = [headers, ...rows].join('\n') + '\n';
        }

        // Overwrite the CSV file with the updated data.
        fs.writeFileSync(FILE_PATH, csvString, 'utf8');

        console.log('Expense deleted successfully');
      });
  });

// List all expense 
program.command('list')
    .description('list all expenses ')
    .action(() => {

        const expenses = []

        fs.createReadStream(FILE_PATH)
            .pipe(csv())
            .on('data', (data) => {
                expenses.push(data)
            })
            .on('end', () => {
                if (expenses.length === 0) {
                    console.log('No expenses');
                    return;
                }

                console.log(`ID     Date     Description     Amount`)
                expenses.forEach(e => {
                    const ID = e.ID.toString().padEnd(5, ' ')
                    const date = e.Date.padEnd(11, ' ')
                    const description = e.Description.padEnd(16, ' ')
                    const amount = `$${e.Amount}`

                    console.log(`${ID}${date}${description}${amount}`)
                })
            })
    })

program.command('summary')
  .description('Gives total expenses, optionally filtered by month')
  .option('-m, --month <number>', 'Gives total for a specified month (1-12)')
  .action((options) => {
    // Array to hold all expense objects from the CSV file
    const expenses = [];
    // Variable to keep track of the total expense amount
    let total = 0;

    // Array of month names, used to display the month name instead of the number
    const monthNames = [
      '', 'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    // Read the CSV file as a stream and parse each row into an object
    fs.createReadStream(FILE_PATH)
      .pipe(csv())
      .on('data', (data) => {
        // Add each parsed row to the expenses array
        expenses.push(data);
      })
      .on('end', () => {
        // Start with all expenses
        let filtered = expenses;
        // Label to append to output, will show month if filtering
        let monthLabel = '';

        // If user provided a month option, filter expenses for that month
        if (options.month) {
          const monthNum = parseInt(options.month, 10); // Convert month argument to number
          const monthName = monthNames[monthNum] || `Month ${monthNum}`; // Get month name for display

          // Filter expenses: only keep ones matching the month
          filtered = expenses.filter(e => {
            // e.Date is in format "8/23/2025" => split into ["8", "23", "2025"]
            // [month] destructures the first element (month) from the array
            const [month] = e.Date.split('/');
            return parseInt(month, 10) === monthNum; // Compare as numbers
          });

          // Update label for output
          monthLabel = ` for ${monthName}`;
        }

        // If no expenses found after filtering, print message and exit
        if (filtered.length === 0) {
          console.log(`No expenses found${monthLabel}.`);
          return;
        }

        // Sum all amounts in filtered expenses
        filtered.forEach(e => {
          // Convert Amount from string to number; fallback to 0 if invalid
          const amount = parseFloat(e.Amount) || 0;
          total += amount;
        });

        // Print total expense, including month label if filtering
        console.log(`Total expenses${monthLabel}: $${total.toFixed(2)}`);
      });
  });






//parsing argv turns the raw string array into a structured object that your .action() callback can work with.
program.parse(process.argv)